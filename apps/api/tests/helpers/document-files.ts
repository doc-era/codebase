import { readFileSync } from 'fs';
import { crc32 } from 'zlib';
import { PDFDocument, StandardFonts } from 'pdf-lib';

/**
 * Small, real document files generated in-test, so the extraction code runs
 * against actual PDF/DOCX bytes instead of mocked parsers.
 */

/**
 * Lets `pdf-parse` (pdfjs) extract text inside Jest.
 *
 * pdfjs runs its worker in the main thread ("fake worker") by loading
 * `pdf.worker.mjs` with a dynamic `import()`, which Jest's CommonJS runtime
 * only allows with `--experimental-vm-modules` (see
 * tests/mocks/pdf-parse-worker.ts). pdfjs first looks for an already loaded
 * worker on `globalThis.pdfjsWorker`, so this evaluates the worker bundle
 * (one self-contained file) in the test's realm and puts it there. Only the
 * JPEG2000 fallback inside it uses `import()`; text extraction never does.
 */
export const loadPdfjsWorkerForJest = () => {
  const globals = globalThis as { pdfjsWorker?: unknown };
  if (globals.pdfjsWorker) {
    return;
  }

  const workerPath = require
    .resolve('pdf-parse')
    .replace(/index\.cjs$/, 'pdf.worker.mjs');
  const source = readFileSync(workerPath, 'utf8')
    .replace('import.meta.url', JSON.stringify(`file://${workerPath}`))
    .replace(
      /^export \{ WorkerMessageHandler \};$/m,
      'globalThis.pdfjsWorker = { WorkerMessageHandler };',
    );

  if (!source.includes('globalThis.pdfjsWorker =')) {
    throw new Error(`Unexpected pdf.worker.mjs layout at ${workerPath}`);
  }

  new Function(source)();
};

/** A PDF with a real text layer: one page per entry of `pages`. */
export const buildTextPdf = async (pages: string[][]): Promise<Buffer> => {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);

  for (const lines of pages) {
    const page = doc.addPage([595, 842]);
    lines.forEach((line, index) =>
      page.drawText(line, { x: 40, y: 800 - index * 16, size: 10, font }),
    );
  }

  return Buffer.from(await doc.save({ useObjectStreams: false }));
};

/**
 * A PDF without any text layer, as a scanner produces (pages that only hold
 * an image). Blank pages are enough: what matters is that there is no text.
 */
export const buildScannedPdf = async (pageCount: number): Promise<Buffer> => {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i++) {
    const page = doc.addPage([595, 842]);
    page.drawRectangle({ x: 40, y: 40, width: 500, height: 700 });
  }
  return Buffer.from(await doc.save({ useObjectStreams: false }));
};

/**
 * A PDF whose trailer declares an `/Encrypt` dictionary, as password-protected
 * files do. The trailer comes after the xref table, so adding the entry does
 * not shift any offset.
 */
export const buildEncryptedPdf = async (): Promise<Buffer> => {
  const plain = (await buildTextPdf([['Conteúdo confidencial']])).toString(
    'latin1',
  );
  const trailerAt = plain.lastIndexOf('trailer');
  const encrypted =
    plain.slice(0, trailerAt) +
    plain
      .slice(trailerAt)
      .replace(
        '<<',
        '<<\n/Encrypt << /Filter /Standard /V 1 /R 2 /O <00> /U <00> /P -4 >>',
      );
  return Buffer.from(encrypted, 'latin1');
};

const xmlEscape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** A minimal but valid .docx (a ZIP of WordprocessingML parts). */
export const buildDocx = (paragraphs: string[]): Buffer => {
  const body = paragraphs
    .map(
      (text) =>
        `<w:p><w:r><w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r></w:p>`,
    )
    .join('');

  return buildZip({
    '[Content_Types].xml':
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '</Types>',
    '_rels/.rels':
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '</Relationships>',
    'word/document.xml':
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      `<w:body>${body}</w:body></w:document>`,
  });
};

/** Uncompressed ("stored") ZIP archive of the given UTF-8 files. */
const buildZip = (files: Record<string, string>): Buffer => {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const [name, content] of Object.entries(files)) {
    const nameBytes = Buffer.from(name, 'utf8');
    const data = Buffer.from(content, 'utf8');
    const checksum = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(0, 8); // stored
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4); // version made by
    central.writeUInt16LE(20, 6); // version needed
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE(offset, 42);

    localParts.push(local, nameBytes, data);
    centralParts.push(central, nameBytes);
    offset += local.length + nameBytes.length + data.length;
  }

  const centralDirectory = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 8);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, centralDirectory, end]);
};
