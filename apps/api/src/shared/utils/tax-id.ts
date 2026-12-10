/** Digits only: strips the mask from a CPF or CNPJ. */
export function normalizeTaxId(value: string): string {
  return (value ?? '').replace(/\D/g, '');
}

/** True when the (already normalized) digits have the length of a CNPJ. */
export function isCnpj(digits: string): boolean {
  return digits.length === 14;
}

/** Validates a CPF (11 digits, not a repeated digit, valid check digits). */
export function isValidCpf(digits: string): boolean {
  const cleanCPF = normalizeTaxId(digits);

  if (cleanCPF.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(cleanCPF)) return false;

  let sum = 0;
  let remainder: number;

  for (let i = 1; i <= 9; i++) {
    sum += parseInt(cleanCPF.substring(i - 1, i)) * (11 - i);
  }
  remainder = (sum * 10) % 11;
  if (remainder === 10 || remainder === 11) remainder = 0;
  if (remainder !== parseInt(cleanCPF.substring(9, 10))) return false;

  sum = 0;
  for (let i = 1; i <= 10; i++) {
    sum += parseInt(cleanCPF.substring(i - 1, i)) * (12 - i);
  }
  remainder = (sum * 10) % 11;
  if (remainder === 10 || remainder === 11) remainder = 0;
  return remainder === parseInt(cleanCPF.substring(10, 11));
}
