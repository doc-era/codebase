const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const decimal2 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const integer = new Intl.NumberFormat("pt-BR");

/** 1.5 → "R$ 1,50" */
export const formatBRL = (value: number) => brl.format(value);

/** 0.5 → "0,50" */
export const formatDecimal2 = (value: number) => decimal2.format(value);

/** 12345 → "12.345" */
export const formatInteger = (value: number) => integer.format(value);
