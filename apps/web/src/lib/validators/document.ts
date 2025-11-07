/**
 * Validates CPF (Cadastro de Pessoas Físicas) format and check digits
 */
export function isValidCPF(cpf: string): boolean {
  if (!cpf) return false;

  // Remove formatting
  const cleanCPF = cpf.replace(/\D/g, "");

  // CPF must have exactly 11 digits
  if (cleanCPF.length !== 11) return false;

  // Reject known invalid CPFs (all digits equal)
  if (/^(\d)\1{10}$/.test(cleanCPF)) return false;

  // Validate first check digit
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(cleanCPF.charAt(i)) * (10 - i);
  }
  let checkDigit = 11 - (sum % 11);
  if (checkDigit >= 10) checkDigit = 0;
  if (checkDigit !== parseInt(cleanCPF.charAt(9))) return false;

  // Validate second check digit
  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += parseInt(cleanCPF.charAt(i)) * (11 - i);
  }
  checkDigit = 11 - (sum % 11);
  if (checkDigit >= 10) checkDigit = 0;
  if (checkDigit !== parseInt(cleanCPF.charAt(10))) return false;

  return true;
}

/**
 * Validates CNPJ (Cadastro Nacional da Pessoa Jurídica) format and check digits
 */
export function isValidCNPJ(cnpj: string): boolean {
  if (!cnpj) return false;

  // Remove formatting
  const cleanCNPJ = cnpj.replace(/\D/g, "");

  // CNPJ must have exactly 14 digits
  if (cleanCNPJ.length !== 14) return false;

  // Reject known invalid CNPJs (all digits equal)
  if (/^(\d)\1{13}$/.test(cleanCNPJ)) return false;

  // Validate first check digit
  const weights1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += parseInt(cleanCNPJ.charAt(i)) * weights1[i];
  }
  let checkDigit = sum % 11 < 2 ? 0 : 11 - (sum % 11);
  if (checkDigit !== parseInt(cleanCNPJ.charAt(12))) return false;

  // Validate second check digit
  const weights2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  sum = 0;
  for (let i = 0; i < 13; i++) {
    sum += parseInt(cleanCNPJ.charAt(i)) * weights2[i];
  }
  checkDigit = sum % 11 < 2 ? 0 : 11 - (sum % 11);
  if (checkDigit !== parseInt(cleanCNPJ.charAt(13))) return false;

  return true;
}

/**
 * Validates either CPF or CNPJ
 */
export function isValidDocument(document: string): boolean {
  if (!document) return false;

  const cleanDocument = document.replace(/\D/g, "");

  if (cleanDocument.length === 11) {
    return isValidCPF(document);
  } else if (cleanDocument.length === 14) {
    return isValidCNPJ(document);
  }

  return false;
}

/**
 * Formats a CPF string (xxx.xxx.xxx-xx)
 */
export function formatCPF(cpf: string): string {
  const clean = cpf.replace(/\D/g, "");
  if (clean.length !== 11) return cpf;

  return clean.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
}

/**
 * Formats a CNPJ string (xx.xxx.xxx/xxxx-xx)
 */
export function formatCNPJ(cnpj: string): string {
  const clean = cnpj.replace(/\D/g, "");
  if (clean.length !== 14) return cnpj;

  return clean.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
}

/**
 * Formats a document (CPF or CNPJ) based on its length
 */
export function formatDocument(document: string): string {
  const clean = document.replace(/\D/g, "");

  if (clean.length === 11) {
    return formatCPF(clean);
  } else if (clean.length === 14) {
    return formatCNPJ(clean);
  }

  return document;
}

/**
 * Removes formatting from document (keeps only numbers)
 */
export function cleanDocument(document: string): string {
  return document.replace(/\D/g, "");
}

/**
 * Applies mask to document input as user types
 */
export function maskDocument(value: string): string {
  const clean = value.replace(/\D/g, "");

  // If less than or equal to 11 digits, assume CPF
  if (clean.length <= 11) {
    return clean
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d{1,2})/, "$1-$2")
      .replace(/(-\d{2})\d+?$/, "$1");
  }

  // Otherwise, assume CNPJ (14 digits)
  return clean
    .replace(/(\d{2})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1/$2")
    .replace(/(\d{4})(\d{1,2})/, "$1-$2")
    .replace(/(-\d{2})\d+?$/, "$1");
}
