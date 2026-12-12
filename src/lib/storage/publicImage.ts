import "server-only";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { saveFile } from "@/lib/storage/localStorage";

const SIGNATURES: Record<string, (data: Buffer) => boolean> = {
  "image/jpeg": (data) => data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff,
  "image/png": (data) => data.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])),
  "image/webp": (data) => data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP",
};

export class PublicImageError extends Error {}

// Recebe a foto enviada num cadastro público, confere a assinatura do arquivo,
// reprocessa com o sharp (remove EXIF/GPS, corrige a orientação, limita o tamanho) e
// salva como WebP em site-media/<pasta>/, servido por /api/site-media/<pasta>/<id>.webp.
export async function savePublicImage(folder: string, file: File): Promise<string> {
  const buffer = Buffer.from(await file.arrayBuffer());
  const signature = SIGNATURES[file.type];
  if (!signature || !signature(buffer)) {
    throw new PublicImageError("Envie a foto em JPEG, PNG ou WebP.");
  }
  let output: Buffer;
  try {
    output = await sharp(buffer, { failOn: "error", limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
  } catch {
    throw new PublicImageError("Não foi possível processar a foto enviada.");
  }
  const name = `${randomUUID()}.webp`;
  await saveFile(`site-media/${folder}/${name}`, output);
  return `/api/site-media/${folder}/${name}`;
}
