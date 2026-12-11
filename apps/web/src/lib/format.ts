const formatters = new Map<string, Intl.NumberFormat>();

function numberFormat(locale: string, options?: Intl.NumberFormatOptions) {
  const key = `${locale}|${JSON.stringify(options ?? {})}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, options);
    formatters.set(key, formatter);
  }
  return formatter;
}

/** 1.5 → "R$ 1,50" (pt-BR) / "R$1.50" (en); the currency is always BRL. */
export const formatBRL = (value: number, locale: string) =>
  numberFormat(locale, { style: "currency", currency: "BRL" }).format(value);

/** 0.5 → "0,50" (pt-BR) / "0.50" (en) */
export const formatDecimal2 = (value: number, locale: string) =>
  numberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);

/** 12345 → "12.345" (pt-BR) / "12,345" (en) */
export const formatInteger = (value: number, locale: string) => numberFormat(locale).format(value);
