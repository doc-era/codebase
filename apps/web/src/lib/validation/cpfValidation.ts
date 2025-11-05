/**
 * Validates a Brazilian CPF (Cadastro de Pessoas Físicas)
 * @param cpf CPF string with or without formatting
 * @returns true if CPF is valid, false otherwise
 */
export function validateCPF(cpf: string): boolean {
  // Remove any non-digit characters
  const cleanCPF = cpf.replace(/\D/g, "");

  // Check if has 11 digits
  if (cleanCPF.length !== 11) {
    return false;
  }

  // Check if all digits are the same (invalid CPFs like 111.111.111-11)
  if (/^(\d)\1{10}$/.test(cleanCPF)) {
    return false;
  }

  // Validate first check digit
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(cleanCPF.charAt(i)) * (10 - i);
  }
  let remainder = 11 - (sum % 11);
  const firstDigit = remainder >= 10 ? 0 : remainder;

  if (firstDigit !== parseInt(cleanCPF.charAt(9))) {
    return false;
  }

  // Validate second check digit
  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += parseInt(cleanCPF.charAt(i)) * (11 - i);
  }
  remainder = 11 - (sum % 11);
  const secondDigit = remainder >= 10 ? 0 : remainder;

  if (secondDigit !== parseInt(cleanCPF.charAt(10))) {
    return false;
  }

  return true;
}

/**
 * Formats a CPF string to XXX.XXX.XXX-XX format
 * @param cpf CPF string with or without formatting
 * @returns Formatted CPF string
 */
export function formatCPF(cpf: string): string {
  const cleanCPF = cpf.replace(/\D/g, "");

  if (cleanCPF.length === 0) {
    return "";
  }

  if (cleanCPF.length <= 3) {
    return cleanCPF;
  }

  if (cleanCPF.length <= 6) {
    return `${cleanCPF.slice(0, 3)}.${cleanCPF.slice(3)}`;
  }

  if (cleanCPF.length <= 9) {
    return `${cleanCPF.slice(0, 3)}.${cleanCPF.slice(3, 6)}.${cleanCPF.slice(6)}`;
  }

  return `${cleanCPF.slice(0, 3)}.${cleanCPF.slice(3, 6)}.${cleanCPF.slice(6, 9)}-${cleanCPF.slice(9, 11)}`;
}

/**
 * Removes all formatting from a CPF string
 * @param cpf Formatted or unformatted CPF string
 * @returns CPF with only digits
 */
export function cleanCPF(cpf: string): string {
  return cpf.replace(/\D/g, "");
}

/**
 * Masks a CPF for display, showing only first 3 and last 2 digits
 * Example: 123.456.789-01 becomes 123.***.***-01
 * @param cpf CPF string with or without formatting
 * @returns Masked CPF string
 */
export function maskCPF(cpf: string): string {
  const cleanCPF = cpf.replace(/\D/g, "");

  if (cleanCPF.length !== 11) {
    return cpf;
  }

  return `${cleanCPF.slice(0, 3)}.***.***-${cleanCPF.slice(9, 11)}`;
}
