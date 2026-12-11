import type { MessageKey } from "@doc-era/i18n";

const sizeFormats = new Map<string, Intl.NumberFormat>();

function sizeFormat(locale: string): Intl.NumberFormat {
  let format = sizeFormats.get(locale);
  if (!format) {
    format = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
    sizeFormats.set(locale, format);
  }
  return format;
}

/** "182 KB", "1,2 MB" (pt-BR decimal comma) or "1.2 MB" (en). */
export function formatFileSize(bytes: number, locale: string = "pt-BR"): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${sizeFormat(locale).format(bytes / (1024 * 1024))} MB`;
  return `${sizeFormat(locale).format(bytes / (1024 * 1024 * 1024))} GB`;
}

const TYPE_LABEL_KEYS: Record<string, MessageKey> = {
  "application/pdf": "portal.fileTypes.pdf",
  "image/jpeg": "portal.fileTypes.jpeg",
  "image/png": "portal.fileTypes.png",
  "application/zip": "portal.fileTypes.zip",
  "text/plain": "portal.fileTypes.text",
  "text/csv": "portal.fileTypes.csv",
  "application/msword": "portal.fileTypes.word",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "portal.fileTypes.word",
  "application/vnd.ms-excel": "portal.fileTypes.excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "portal.fileTypes.excel",
  "application/xml": "portal.fileTypes.xml",
  "text/xml": "portal.fileTypes.xml",
};

/** Catalog key of a mime type's label (render it with `t(...)`). */
export function fileTypeKey(mimeType: string): MessageKey {
  return TYPE_LABEL_KEYS[mimeType] ?? "portal.fileTypes.other";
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

/** Arguments of `portal.upload.tooLarge` (same as the API's `errors.portal.requests.uploadTooLarge`). */
export function uploadTooLargeParams(size: number): { mb: number; maxMb: number } {
  const mb = Math.ceil((size / (1024 * 1024)) * 10) / 10;
  return { mb, maxMb: UPLOAD_MAX_BYTES / (1024 * 1024) };
}
