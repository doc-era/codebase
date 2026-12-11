import {
  ALLOWED_UPLOAD_TYPES,
  detectContent,
  PORTAL_UPLOAD_MAX_BYTES,
  PORTAL_UPLOAD_MAX_FILES,
  uploadTooLargeException,
} from './upload-content-check';

const bytes = (...values: number[]) => Buffer.from(values);
const withTail = (head: Buffer, tail = 64) =>
  Buffer.concat([head, Buffer.alloc(tail, 0x41)]);

describe('upload-content-check', () => {
  it('limits are 50 MB and 20 files', () => {
    expect(PORTAL_UPLOAD_MAX_BYTES).toBe(52_428_800);
    expect(PORTAL_UPLOAD_MAX_FILES).toBe(20);
  });

  it('allows exactly the listed types, each with its extension and magic', () => {
    expect(
      Object.fromEntries(
        Object.entries(ALLOWED_UPLOAD_TYPES).map(([mime, t]) => [
          mime,
          `${t.ext}:${t.magic}`,
        ]),
      ),
    ).toEqual({
      'application/pdf': '.pdf:pdf',
      'image/jpeg': '.jpg:jpeg',
      'image/png': '.png:png',
      'application/msword': '.doc:ole',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
        '.docx:zip',
      'application/vnd.ms-excel': '.xls:ole',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
        '.xlsx:zip',
      'text/csv': '.csv:text',
      'text/plain': '.txt:text',
      'application/xml': '.xml:text',
      'text/xml': '.xml:text',
    });
  });

  describe('detectContent', () => {
    it.each([
      ['pdf', withTail(Buffer.from('%PDF-1.7\n'))],
      ['png', withTail(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))],
      ['jpeg', withTail(bytes(0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10))],
      ['zip', withTail(bytes(0x50, 0x4b, 0x03, 0x04, 0x14, 0x00))],
      [
        'ole',
        withTail(bytes(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0x00)),
      ],
      ['text', Buffer.from('nome;cpf\nMaria;529.982.247-25\n')],
      ['text', Buffer.from('<?xml version="1.0"?><nfe>ação</nfe>')],
      // Excel's pt-BR CSV export is Windows-1252, not UTF-8
      ['text', Buffer.from('nome;cidade\r\nJoão;São Gonçalo\r\n', 'latin1')],
      ['text', Buffer.from('a\tb\fc\r\n')],
    ])('recognizes %s', (kind, content) => {
      expect(detectContent(content)).toBe(kind);
    });

    it('a UTF-8 character cut at the 4 KB boundary still counts as text', () => {
      const head = Buffer.concat([
        Buffer.alloc(4095, 0x61),
        Buffer.from('ç').subarray(0, 1),
      ]);
      expect(head).toHaveLength(4096);
      expect(detectContent(head)).toBe('text');
    });

    it.each([
      [
        'a renamed Windows executable (MZ)',
        withTail(bytes(0x4d, 0x5a, 0x90, 0x00)),
      ],
      ['bytes with a NUL', Buffer.from('abc\u0000def')],
      ['control bytes (binary)', bytes(0x61, 0x62, 0x01, 0x02, 0x1b, 0x63)],
      ['a single escape byte', Buffer.from('texto\u001b[31m')],
      ['an empty file', Buffer.alloc(0)],
      [
        'a truncated PNG signature',
        bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a),
      ],
    ])('returns null for %s', (_, content) => {
      expect(detectContent(content)).toBeNull();
    });

    it('only looks at the first 4 KB for text', () => {
      const content = Buffer.concat([
        Buffer.alloc(4096, 0x61),
        bytes(0x00, 0xff),
      ]);
      expect(detectContent(content)).toBe('text');
    });
  });

  it('reports the size in MB (rounded up) and the limit as catalog params', () => {
    const over = uploadTooLargeException(PORTAL_UPLOAD_MAX_BYTES + 1);
    expect(over.code).toBe('errors.portal.requests.uploadTooLarge');
    expect(over.getStatus()).toBe(400);
    expect(over.params).toEqual({ mb: 50.1, maxMb: 50 });
    expect(over.message).toBe('O arquivo tem 50,1 MB e o limite é 50 MB');
    expect(uploadTooLargeException(60 * 1024 * 1024).params).toEqual({
      mb: 60,
      maxMb: 50,
    });
  });
});
