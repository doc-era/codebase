/**
 * Parse string YYYY-MM-DD para Date sem timezone issues.
 * Usa valores locais (ano, mês, dia) em vez de conversão UTC.
 *
 * @param dateString - String no formato YYYY-MM-DD
 * @returns Date object com timezone local
 *
 * @example
 * parseDate("2025-01-15") // Date(2025, 0, 15) - dia 15 independente do timezone
 */
export function parseDate(dateString: string): Date {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/**
 * Formata Date para string YYYY-MM-DD sem timezone issues.
 * Usa valores locais (ano, mês, dia) em vez de conversão UTC.
 *
 * @param date - Date object
 * @returns String no formato YYYY-MM-DD
 *
 * @example
 * formatDateToString(new Date(2025, 0, 15)) // "2025-01-15"
 */
export function formatDateToString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Formata bytes em formato legível (Bytes, KB, MB, GB), com o formato numérico
 * do idioma ativo. As unidades são símbolos iguais nos dois idiomas.
 *
 * @param bytes - Número de bytes
 * @param locale - Idioma ativo (`useLocale()`)
 * @returns String formatada com unidade apropriada
 *
 * @example
 * formatBytes(0, "pt-BR") // "0 Bytes"
 * formatBytes(1024, "en") // "1 KB"
 * formatBytes(1536, "en") // "1.5 KB"
 * formatBytes(1536, "pt-BR") // "1,5 KB"
 */
export function formatBytes(bytes: number, locale: string): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const value = Math.round((bytes / Math.pow(k, i)) * 100) / 100;
  return `${new Intl.NumberFormat(locale).format(value)} ${sizes[i]}`;
}

/**
 * Calcula dias até uma data.
 *
 * @param dateString - String no formato YYYY-MM-DD
 * @returns Número de dias até a data (negativo se passada)
 *
 * @example
 * getDaysUntilDate("2025-12-25") // retorna dias até 25 de dezembro de 2025
 * getDaysUntilDate("2020-01-01") // retorna número negativo (data passada)
 */
export function getDaysUntilDate(dateString: string): number {
  const target = parseDate(dateString);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffMs = target.getTime() - today.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Retorna urgência da data baseado em dias restantes e status de resolução.
 *
 * @param dateString - String no formato YYYY-MM-DD
 * @param resolved - Se a data foi resolvida
 * @returns Nível de urgência
 *
 * @example
 * getDateUrgency("2025-10-20", false) // pode retornar "urgent", "warning", "normal" ou "overdue"
 * getDateUrgency("2025-10-20", true) // retorna "resolved"
 */
export function getDateUrgency(
  dateString: string,
  resolved: boolean
): "overdue" | "urgent" | "warning" | "normal" | "resolved" {
  if (resolved) return "resolved";
  const days = getDaysUntilDate(dateString);
  if (days < 0) return "overdue";
  if (days <= 7) return "urgent";
  if (days <= 30) return "warning";
  return "normal";
}

/**
 * Gera URL para navegação até um documento ou pasta específica.
 *
 * @param orgId - ID da organização
 * @param itemId - ID do item (documento ou pasta)
 * @param itemType - Tipo do item ("folder" ou "document")
 * @returns URL completa com query params
 *
 * @example
 * getDocumentUrl("org-123", "doc-456", "document")
 * // retorna "/dashboard/org-123/documents?itemId=doc-456&itemType=document"
 */
export function getDocumentUrl(
  orgId: string,
  itemId: string,
  itemType: "folder" | "document"
): string {
  const params = new URLSearchParams();
  params.set("itemId", itemId);
  params.set("itemType", itemType);
  return `/dashboard/${orgId}/documents?${params.toString()}`;
}
