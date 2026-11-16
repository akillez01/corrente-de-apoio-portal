// Documentos do atendimento (relatórios, documentos, fotos e vídeos) anexados pela equipe
// do Serviço Social ao prontuário. Sem "server-only": também valida no navegador.

export const DOCUMENT_TIPOS = ["relatorio", "documento", "foto", "video"] as const;
export type DocumentoTipo = (typeof DOCUMENT_TIPOS)[number];

export const DOCUMENT_TIPO_LABEL: Record<DocumentoTipo, string> = {
  relatorio: "Relatório",
  documento: "Documento",
  foto: "Foto",
  video: "Vídeo",
};

type Kind = "documento" | "imagem" | "video";

// O tipo do arquivo vem da extensão (o navegador às vezes não informa ou informa errado,
// ex.: HEIC do iPhone). Nada de HTML, SVG ou executáveis.
const EXTENSIONS: Record<string, { contentType: string; kind: Kind }> = {
  pdf: { contentType: "application/pdf", kind: "documento" },
  doc: { contentType: "application/msword", kind: "documento" },
  docx: { contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", kind: "documento" },
  odt: { contentType: "application/vnd.oasis.opendocument.text", kind: "documento" },
  xls: { contentType: "application/vnd.ms-excel", kind: "documento" },
  xlsx: { contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", kind: "documento" },
  ods: { contentType: "application/vnd.oasis.opendocument.spreadsheet", kind: "documento" },
  txt: { contentType: "text/plain; charset=utf-8", kind: "documento" },
  jpg: { contentType: "image/jpeg", kind: "imagem" },
  jpeg: { contentType: "image/jpeg", kind: "imagem" },
  png: { contentType: "image/png", kind: "imagem" },
  webp: { contentType: "image/webp", kind: "imagem" },
  gif: { contentType: "image/gif", kind: "imagem" },
  heic: { contentType: "image/heic", kind: "imagem" },
  heif: { contentType: "image/heif", kind: "imagem" },
  mp4: { contentType: "video/mp4", kind: "video" },
  m4v: { contentType: "video/mp4", kind: "video" },
  mov: { contentType: "video/quicktime", kind: "video" },
  webm: { contentType: "video/webm", kind: "video" },
  "3gp": { contentType: "video/3gpp", kind: "video" },
};

export const ACCEPT_ATTR = Object.keys(EXTENSIONS).map((ext) => `.${ext}`).join(",");

export const MAX_BYTES_BY_KIND: Record<Kind, number> = {
  documento: 25 * 1024 * 1024,
  imagem: 25 * 1024 * 1024,
  video: 500 * 1024 * 1024,
};

export const LIMITS_LABEL = "documentos e fotos até 25 MB; vídeos até 500 MB";
export const MAX_DOCUMENTS_PER_CASE = 200;

export function fileExtension(name: string): string {
  const match = /\.([A-Za-z0-9]{1,5})$/.exec(name.trim());
  return match ? match[1].toLowerCase() : "";
}

export function describeFile(name: string): { ext: string; contentType: string; kind: Kind } | null {
  const ext = fileExtension(name);
  const info = EXTENSIONS[ext];
  return info ? { ext, ...info } : null;
}

// Erro de validação do arquivo, ou null se ele pode ser enviado.
export function validateFile(name: string, size: number): string | null {
  const info = describeFile(name);
  if (!info) return `"${name}": formato não aceito. Use PDF, Word, Excel, ODT, TXT, fotos (JPG, PNG, HEIC…) ou vídeos (MP4, MOV, WEBM).`;
  if (size <= 0) return `"${name}" está vazio.`;
  const max = MAX_BYTES_BY_KIND[info.kind];
  if (size > max) return `"${name}" passa do limite (${LIMITS_LABEL}).`;
  return null;
}

export function suggestedTipo(name: string): DocumentoTipo {
  const kind = describeFile(name)?.kind;
  if (kind === "imagem") return "foto";
  if (kind === "video") return "video";
  return "relatorio";
}

// Pode abrir direto no navegador (sem forçar download)?
export function isInlineViewable(contentType: string): boolean {
  return (
    contentType === "application/pdf" ||
    ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(contentType) ||
    ["video/mp4", "video/webm", "video/quicktime"].includes(contentType)
  );
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2).replace(".", ",")} GB`;
}
