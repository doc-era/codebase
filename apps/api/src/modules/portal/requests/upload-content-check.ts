import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';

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

/**
 * 400 "The file is <x> MB and the limit is 50 MB": x is rounded up to 0.1 MB
 * and both numbers are formatted by the catalog for the caller's language.
 */
export function uploadTooLargeException(size: number): AppException {
  const mb = Math.ceil((size / (1024 * 1024)) * 10) / 10;
  return new AppException(
    HttpStatus.BAD_REQUEST,
    'errors.portal.requests.uploadTooLarge',
    { mb, maxMb: PORTAL_UPLOAD_MAX_BYTES / (1024 * 1024) },
  );
}

/** Longest base name kept (the extension is added after it). */
export const PORTAL_FILENAME_MAX_BASE = 200;
const FALLBACK_BASE = 'arquivo';

/**
 * The name a client's upload is stored and later downloaded under. The
 * client chooses the name, but only the key's type was checked, so the name
 * always ends in that type's extension (`ext`, e.g. '.txt'):
 *
 * - only the last path segment is kept (`/` and `\` are separators), control
 *   characters are dropped, and whitespace and dots are trimmed from both ends;
 * - the last extension (a dot plus 1–10 letters/digits, at least one letter)
 *   is dropped, whatever it is; when what is left then ends in `ext`, that is
 *   dropped too, so `a.pdf` stays `a.pdf` and `a.PDF` becomes `a.pdf`;
 * - the base is capped at 200 characters, `arquivo` when nothing is left,
 *   and `ext` is appended.
 *
 * So `x.js` on a `.txt` key is `x.txt`, `Nota fiscal.pdf.js` on a `.txt` key
 * is `Nota fiscal.pdf.txt` (only the last extension is replaced: the name
 * still ends in the checked type), and `../../a.pdf` is `a.pdf`.
 */
export function portalUploadFilename(filename: string, ext: string): string {
  const trimEnds = (s: string) => s.replace(/^[\s.]+|[\s.]+$/g, '');
  const segments = filename
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .split(/[/\\]/);
  // Trailing dots and spaces only: a leading dot may start the extension.
  let base = segments[segments.length - 1].replace(/[\s.]+$/, '');

  const lastExt = /\.([A-Za-z0-9]{1,10})$/.exec(base);
  if (lastExt && /[A-Za-z]/.test(lastExt[1])) {
    base = base.slice(0, lastExt.index);
  }
  base = trimEnds(base);
  if (base.toLowerCase().endsWith(ext.toLowerCase())) {
    base = trimEnds(base.slice(0, base.length - ext.length));
  }

  base = trimEnds(Array.from(base).slice(0, PORTAL_FILENAME_MAX_BASE).join(''));
  return `${base || FALLBACK_BASE}${ext}`;
}
