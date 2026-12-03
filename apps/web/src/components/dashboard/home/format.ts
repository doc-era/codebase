const numberFormat = new Intl.NumberFormat("pt-BR");

/** 1284 -> "1.284" */
export function formatCount(value: number) {
  return numberFormat.format(value);
}

/** Bytes in pt-BR with a decimal comma: 13314398617 -> "12,4 GB" */
export function formatStorage(bytes: number) {
  if (!bytes) return "0 MB";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, i);
  return `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: value < 10 ? 1 : 0 }).format(value)} ${units[i]}`;
}

/** "Venceu há 3 dias" / "Venceu ontem" / "Vence hoje" / "Em 5 dias" */
export function describeDaysUntil(daysUntil: number) {
  if (daysUntil < -1) return `Venceu há ${Math.abs(daysUntil)} dias`;
  if (daysUntil === -1) return "Venceu ontem";
  if (daysUntil === 0) return "Vence hoje";
  if (daysUntil === 1) return "Amanhã";
  return `Em ${daysUntil} dias`;
}

export function initialsOf(firstName?: string, lastName?: string) {
  return `${firstName?.[0] ?? ""}${lastName?.[0] ?? ""}`.toUpperCase() || "?";
}
