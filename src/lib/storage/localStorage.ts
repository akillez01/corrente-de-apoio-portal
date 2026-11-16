import "server-only";
import { mkdir, readFile as fsReadFile, rm, stat, writeFile } from "fs/promises";
import { dirname, resolve, sep } from "path";
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// Backend de anexos: Cloudflare R2 (S3-compatível) quando R2_BUCKET está definido
// (necessário na Vercel, onde o disco é efêmero); caso contrário, disco local em STORAGE_DIR.
const STORAGE_ROOT = resolve(process.env.STORAGE_DIR ?? "./.data/uploads");

let r2Client: S3Client | null = null;

function getR2(): { client: S3Client; bucket: string } | null {
  const bucket = process.env.R2_BUCKET;
  if (!bucket) return null;
  if (!r2Client) {
    const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env;
    if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) {
      throw new Error("Credenciais do R2 incompletas (R2_ACCOUNT_ID/R2_ACCESS_KEY_ID/R2_SECRET_ACCESS_KEY).");
    }
    r2Client = new S3Client({
      region: "auto",
      endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
      // Sem isso o SDK põe um checksum (do corpo vazio) nas URLs assinadas de PUT e o
      // R2 recusa o arquivo que o navegador envia.
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
  }
  return { client: r2Client, bucket };
}

function resolvePath(relativePath: string): string {
  const full = resolve(STORAGE_ROOT, relativePath);
  if (full !== STORAGE_ROOT && !full.startsWith(STORAGE_ROOT + sep)) {
    throw new Error("Caminho de arquivo inválido.");
  }
  return full;
}

// Mesma guarda contra path traversal, aplicada à chave do objeto no R2.
function safeKey(relativePath: string): string {
  const segments = relativePath.split("/");
  if (relativePath.startsWith("/") || segments.some((s) => s === ".." || s === "." || s === "")) {
    throw new Error("Caminho de arquivo inválido.");
  }
  return relativePath;
}

export async function saveFile(relativePath: string, buffer: Buffer): Promise<void> {
  const r2 = getR2();
  if (r2) {
    await r2.client.send(new PutObjectCommand({ Bucket: r2.bucket, Key: safeKey(relativePath), Body: buffer }));
    return;
  }
  const full = resolvePath(relativePath);
  await mkdir(dirname(full), { recursive: true });
  await writeFile(full, buffer);
}

export async function readFile(relativePath: string): Promise<Buffer> {
  const r2 = getR2();
  if (r2) {
    const res = await r2.client.send(new GetObjectCommand({ Bucket: r2.bucket, Key: safeKey(relativePath) }));
    if (!res.Body) throw new Error("Arquivo não encontrado.");
    return Buffer.from(await res.Body.transformToByteArray());
  }
  return fsReadFile(resolvePath(relativePath));
}

// true quando os arquivos ficam no R2 (produção). Nesse modo o navegador envia e baixa
// arquivos grandes direto do bucket por URLs assinadas, sem passar pela função da Vercel
// (que recusa corpos acima de ~4,5 MB).
export function isRemoteStorage(): boolean {
  return Boolean(process.env.R2_BUCKET);
}

// URL assinada para o navegador enviar um arquivo (PUT) direto ao R2.
export async function presignUpload(relativePath: string, contentType: string, size: number, expiresIn = 900): Promise<string> {
  const r2 = getR2();
  if (!r2) throw new Error("Upload direto exige o R2 configurado.");
  return getSignedUrl(
    r2.client,
    new PutObjectCommand({ Bucket: r2.bucket, Key: safeKey(relativePath), ContentType: contentType, ContentLength: size }),
    { expiresIn, signableHeaders: new Set(["content-type", "content-length"]) },
  );
}

// URL assinada de curta duração para abrir/baixar um arquivo privado do R2.
export async function presignDownload(
  relativePath: string,
  options: { contentType: string; disposition: string },
  expiresIn = 300,
): Promise<string> {
  const r2 = getR2();
  if (!r2) throw new Error("Download direto exige o R2 configurado.");
  return getSignedUrl(
    r2.client,
    new GetObjectCommand({
      Bucket: r2.bucket,
      Key: safeKey(relativePath),
      ResponseContentType: options.contentType,
      ResponseContentDisposition: options.disposition,
      ResponseCacheControl: "private, no-store",
    }),
    { expiresIn },
  );
}

// Tamanho e tipo do arquivo salvo, ou null se ele não existe.
export async function headFile(relativePath: string): Promise<{ size: number; contentType: string | null } | null> {
  const r2 = getR2();
  if (r2) {
    try {
      const res = await r2.client.send(new HeadObjectCommand({ Bucket: r2.bucket, Key: safeKey(relativePath) }));
      return { size: res.ContentLength ?? 0, contentType: res.ContentType ?? null };
    } catch (error) {
      const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
      if (status === 404 || (error as { name?: string }).name === "NotFound") return null;
      throw error;
    }
  }
  try {
    const info = await stat(resolvePath(relativePath));
    return { size: info.size, contentType: null };
  } catch (error) {
    if ((error as { code?: string }).code === "ENOENT") return null;
    throw error;
  }
}

export async function deleteFile(relativePath: string): Promise<void> {
  const r2 = getR2();
  if (r2) {
    await r2.client.send(new DeleteObjectCommand({ Bucket: r2.bucket, Key: safeKey(relativePath) }));
    return;
  }
  await rm(resolvePath(relativePath), { force: true });
}
