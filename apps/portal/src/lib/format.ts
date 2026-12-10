const sizeFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

/** "182 KB", "1,2 MB" (pt-BR decimal comma). */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${sizeFormat.format(bytes / (1024 * 1024))} MB`;
  return `${sizeFormat.format(bytes / (1024 * 1024 * 1024))} GB`;
}

const TYPE_LABELS: Record<string, string> = {
  "application/pdf": "PDF",
  "image/jpeg": "Imagem JPG",
  "image/png": "Imagem PNG",
  "application/zip": "Arquivo ZIP",
  "text/plain": "Texto",
  "text/csv": "Planilha CSV",
  "application/msword": "Documento Word",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "Documento Word",
  "application/vnd.ms-excel": "Planilha Excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "Planilha Excel",
  "application/xml": "XML",
  "text/xml": "XML",
};

export function fileTypeLabel(mimeType: string): string {
  return TYPE_LABELS[mimeType] ?? "Arquivo";
}

/** Up to two initials: "Martins Contabilidade" → "MC". */
export function initials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 2 || /^[A-ZÀ-Ú]/.test(w));
  const picked = words.length > 1 ? [words[0], words[words.length - 1]] : words.slice(0, 1);
  return picked.map((w) => w[0]).join("").toUpperCase() || "?";
}

// What a client may upload (mirrors apps/api/src/modules/portal/requests/upload-content-check.ts).
export const UPLOAD_MAX_BYTES = 52_428_800;
export const UPLOAD_MAX_FILES = 20;

const UPLOAD_MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  csv: "text/csv",
  txt: "text/plain",
  xml: "application/xml",
};
const UPLOAD_MIMES = new Set([...Object.values(UPLOAD_MIME_BY_EXT), "text/xml"]);

/** `accept` for the file input: extensions, plus `image/*` so phones offer the camera. */
export const UPLOAD_ACCEPT = `image/*,${Object.keys(UPLOAD_MIME_BY_EXT)
  .map((e) => `.${e}`)
  .join(",")}`;

/**
 * The mime type to declare for an upload. Browsers report .csv as
 * application/vnd.ms-excel (Windows), .xml as text/xml and .txt as empty, so
 * the extension wins; `file.type` is only a fallback. Null when not accepted.
 */
export function uploadMimeType(file: { name: string; type: string }): string | null {
  const ext = file.name.includes(".") ? file.name.split(".").pop()!.toLowerCase() : "";
  if (UPLOAD_MIME_BY_EXT[ext]) return UPLOAD_MIME_BY_EXT[ext];
  return UPLOAD_MIMES.has(file.type) ? file.type : null;
}

/** "O arquivo tem 52,3 MB e o limite é 50 MB" (same text as the server). */
export function uploadSizeMessage(size: number): string {
  const mb = Math.ceil((size / (1024 * 1024)) * 10) / 10;
  return `O arquivo tem ${mb.toLocaleString("pt-BR")} MB e o limite é 50 MB`;
}
