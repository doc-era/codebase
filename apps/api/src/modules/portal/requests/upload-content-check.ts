/**
 * What a client may upload through the portal, and the content check the
 * submit runs on each uploaded object. The declared type (signed into the
 * presigned PUT) is never trusted alone: the first bytes must match it.
 */
export type UploadMagic = 'pdf' | 'png' | 'jpeg' | 'zip' | 'ole' | 'text';

export const ALLOWED_UPLOAD_TYPES: Readonly<
  Record<string, { ext: string; magic: UploadMagic }>
> = {
  'application/pdf': { ext: '.pdf', magic: 'pdf' },
  'image/jpeg': { ext: '.jpg', magic: 'jpeg' },
  'image/png': { ext: '.png', magic: 'png' },
  'application/msword': { ext: '.doc', magic: 'ole' },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {
    ext: '.docx',
    magic: 'zip',
  },
  'application/vnd.ms-excel': { ext: '.xls', magic: 'ole' },
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': {
    ext: '.xlsx',
    magic: 'zip',
  },
  'text/csv': { ext: '.csv', magic: 'text' },
  'text/plain': { ext: '.txt', magic: 'text' },
  'application/xml': { ext: '.xml', magic: 'text' },
  'text/xml': { ext: '.xml', magic: 'text' },
};

/** 50 MB per file. */
export const PORTAL_UPLOAD_MAX_BYTES = 52_428_800;
export const PORTAL_UPLOAD_MAX_FILES = 20;
/** Bytes read from each object to check its content. */
export const CONTENT_SNIFF_BYTES = 4096;

const SIGNATURES: Array<[Exclude<UploadMagic, 'text'>, number[]]> = [
  ['pdf', [0x25, 0x50, 0x44, 0x46, 0x2d]], // %PDF-
  ['png', [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  ['jpeg', [0xff, 0xd8, 0xff]],
  ['zip', [0x50, 0x4b, 0x03, 0x04]], // docx, xlsx
  ['ole', [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]], // doc, xls
];

const startsWith = (bytes: Buffer, signature: number[]) =>
  bytes.length >= signature.length &&
  signature.every((byte, i) => bytes[i] === byte);

/** C0 control bytes plain text may hold: tab, LF, form feed, CR. */
const TEXT_CONTROLS = new Set([0x09, 0x0a, 0x0c, 0x0d]);

/**
 * The kind of content `bytes` (the start of a file) holds, or null when it is
 * none of the accepted ones. Text means the first 4 KB has no NUL and no C0
 * control byte other than tab, LF, form feed and CR. Bytes 0x80–0xFF are
 * allowed, so UTF-8 and the Windows-1252/Latin-1 CSV and TXT exports common in
 * pt-BR both pass. Empty is null.
 */
export function detectContent(bytes: Buffer): UploadMagic | null {
  for (const [kind, signature] of SIGNATURES) {
    if (startsWith(bytes, signature)) return kind;
  }
  const head = bytes.subarray(0, CONTENT_SNIFF_BYTES);
  if (head.length === 0) return null;
  for (const byte of head) {
    if (byte < 0x20 && !TEXT_CONTROLS.has(byte)) return null;
  }
  return 'text';
}

/** "O arquivo tem <x> MB e o limite é 50 MB" (x rounded up to 0,1 MB). */
export function uploadSizeMessage(size: number): string {
  const mb = Math.ceil((size / (1024 * 1024)) * 10) / 10;
  return `O arquivo tem ${mb.toLocaleString('pt-BR')} MB e o limite é 50 MB`;
}
