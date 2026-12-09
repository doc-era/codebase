/** `document_folders.name` is a VARCHAR(255). */
export const FOLDER_NAME_MAX_LENGTH = 255;

/** `"Maria Souza (123.456.789-00)"`, or `"Maria Souza"` without a document. */
export function customerFolderBaseName(customer: {
  name: string;
  document: string | null;
}): string {
  return customer.document
    ? `${customer.name} (${customer.document})`
    : customer.name;
}

/**
 * The n-th candidate name: `base` for n = 1, `"<base> (n)"` from 2 on. The
 * base is cut (by characters, not UTF-16 units) so the result fits in 255.
 */
export function withNameSuffix(base: string, n: number): string {
  const suffix = n <= 1 ? '' : ` (${n})`;
  const chars = Array.from(base);
  const room = FOLDER_NAME_MAX_LENGTH - suffix.length;
  const trimmed = chars.length > room ? chars.slice(0, room).join('') : base;
  return `${trimmed}${suffix}`;
}
