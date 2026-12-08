import { PDFDocument } from 'pdf-lib';

export type PdfProtection = {
  isProtected: boolean;
  /** Why pdf-lib could not load the file, when it could not. */
  loadError?: Error;
};

const ENCRYPTION_HINTS = ['encrypt', 'password', 'protected'];

/**
 * Whether a PDF is password-protected, by loading it with pdf-lib (which
 * refuses encrypted files). A load error that does not mention encryption
 * (e.g. a damaged file) is reported as not protected, with `loadError` set.
 */
export async function checkPdfProtection(
  data: Uint8Array | ArrayBuffer,
): Promise<PdfProtection> {
  try {
    await PDFDocument.load(data, { ignoreEncryption: false });
    return { isProtected: false };
  } catch (error) {
    const message = (error?.message ?? '').toLowerCase();
    return {
      isProtected: ENCRYPTION_HINTS.some((hint) => message.includes(hint)),
      loadError: error,
    };
  }
}
