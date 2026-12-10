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
