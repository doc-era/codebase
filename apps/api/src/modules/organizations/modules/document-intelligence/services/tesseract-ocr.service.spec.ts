import { mkdtemp, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { createScheduler, createWorker } from 'tesseract.js';
import { TesseractOcrService } from './tesseract-ocr.service';
import {
  buildDocx,
  buildEncryptedPdf,
  buildScannedPdf,
  buildTextPdf,
  loadPdfjsWorkerForJest,
} from '../../../../../../tests/helpers/document-files';

jest.mock('tesseract.js', () => ({
  createWorker: jest.fn(),
  createScheduler: jest.fn(),
}));

describe('TesseractOcrService', () => {
  const scheduler = {
    addWorker: jest.fn(),
    addJob: jest.fn(),
    terminate: jest.fn(),
  };

  beforeEach(() => {
    jest.mocked(createWorker).mockResolvedValue({} as any);
    jest.mocked(createScheduler).mockReturnValue(scheduler as any);
    scheduler.addJob.mockResolvedValue({
      data: { text: '  texto  ', confidence: 91 },
    });
    scheduler.terminate.mockResolvedValue(undefined);
  });

  it('reuses one worker for every image', async () => {
    const service = new TesseractOcrService();

    const results = await Promise.all([
      service.processImage('/tmp/a.png'),
      service.processImage('/tmp/b.png'),
      service.processImage('/tmp/c.png'),
    ]);

    expect(createWorker).toHaveBeenCalledTimes(1);
    expect(scheduler.addWorker).toHaveBeenCalledTimes(1);
    expect(scheduler.addJob).toHaveBeenCalledTimes(3);
    expect(scheduler.addJob).toHaveBeenCalledWith('recognize', '/tmp/b.png');
    expect(results[0]).toMatchObject({
      text: 'texto',
      confidence: 91,
      pageCount: 1,
    });
  });

  it('retries starting the worker after a failed start', async () => {
    jest
      .mocked(createWorker)
      .mockRejectedValueOnce(new Error('no traineddata'));
    const service = new TesseractOcrService();

    await expect(service.processImage('/tmp/a.png')).rejects.toThrow(
      'no traineddata',
    );
    await expect(service.processImage('/tmp/a.png')).resolves.toMatchObject({
      text: 'texto',
    });
    expect(createWorker).toHaveBeenCalledTimes(2);
  });

  it('terminates the worker when the module is destroyed', async () => {
    const service = new TesseractOcrService();
    await service.processImage('/tmp/a.png');

    await service.onModuleDestroy();

    expect(scheduler.terminate).toHaveBeenCalledTimes(1);
  });

  it('does not start a worker just to destroy it', async () => {
    const service = new TesseractOcrService();

    await service.onModuleDestroy();

    expect(createWorker).not.toHaveBeenCalled();
  });

  describe('processDocument with real files', () => {
    const PDF = 'application/pdf';
    const DOCX =
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    let dir: string;
    let service: TesseractOcrService;

    const writeFixture = async (name: string, content: Buffer | string) => {
      const filePath = join(dir, name);
      await writeFile(filePath, content);
      return filePath;
    };

    beforeAll(async () => {
      loadPdfjsWorkerForJest();
      dir = await mkdtemp(join(tmpdir(), 'ocr-spec-'));
    });

    afterAll(async () => {
      await rm(dir, { recursive: true, force: true });
    });

    beforeEach(() => {
      service = new TesseractOcrService();
    });

    afterEach(async () => {
      await service.onModuleDestroy();
    });

    describe('PDF', () => {
      it('reads the text layer of a digital PDF without running OCR', async () => {
        const filePath = await writeFixture(
          'contrato.pdf',
          await buildTextPdf([
            [
              'CONTRATO DE PRESTAÇÃO DE SERVIÇOS',
              'Cláusula 1. O contratante pagará o valor mensal acordado.',
            ],
            [
              'Cláusula 7. Vencimento: 15/03/2099',
              'Vigência de 12 meses a contar da assinatura.',
            ],
          ]),
        );

        const result = await service.processDocument(filePath, PDF);

        expect(result.text).toContain('CONTRATO DE PRESTAÇÃO DE SERVIÇOS');
        expect(result.text).toContain('Vencimento: 15/03/2099');
        expect(result).toMatchObject({
          confidence: 100,
          pageCount: 2,
          language: 'pt-BR',
          isProtected: false,
          ocrPages: 0, // text layer, no OCR: nothing to bill
        });
        expect(createWorker).not.toHaveBeenCalled();
      });

      it('flags a scanned PDF (no text layer) as not extracted, keeping its page count', async () => {
        const filePath = await writeFixture(
          'scan.pdf',
          await buildScannedPdf(1),
        );

        const result = await service.processDocument(filePath, PDF);

        // OCR of scanned PDFs is not implemented: the result must say so
        // (confidence 0) instead of passing as a successful extraction.
        expect(result.confidence).toBe(0);
        expect(result.pageCount).toBe(1);
        expect(result.text).toMatch(/^\[.*\]$/);
      });

      it('still flags a long scanned PDF as scanned (page separators are not text)', async () => {
        // pdf-parse joins pages with "-- n of N --" markers; ten of them
        // used to exceed the 100-character threshold for "has text".
        const filePath = await writeFixture(
          'scan-10.pdf',
          await buildScannedPdf(10),
        );

        const result = await service.processDocument(filePath, PDF);

        expect(result.confidence).toBe(0);
        expect(result.pageCount).toBe(10);
        expect(result.text).not.toContain('-- 1 of 10 --');
      });

      it('returns a "protected" result for a password-protected PDF instead of failing', async () => {
        const filePath = await writeFixture(
          'protegido.pdf',
          await buildEncryptedPdf(),
        );

        const result = await service.processDocument(filePath, PDF, 'senha');

        expect(result).toMatchObject({
          isProtected: true,
          confidence: 0,
          pageCount: 0,
        });
        expect(result.text).toContain('protegido por senha');
      });

      it('returns a "corrupted" result for a file that is not a PDF', async () => {
        const filePath = await writeFixture(
          'quebrado.pdf',
          Buffer.from('isto não é um PDF, apenas texto com extensão errada'),
        );

        const result = await service.processDocument(filePath, PDF);

        expect(result).toMatchObject({
          isProtected: false,
          confidence: 0,
          pageCount: 0,
        });
        expect(result.text).toContain('corrompido');
      });

      it('returns a "corrupted" result for a truncated PDF', async () => {
        const full = await buildTextPdf([['Documento que será cortado']]);
        const filePath = await writeFixture(
          'truncado.pdf',
          full.subarray(0, 300),
        );

        const result = await service.processDocument(filePath, PDF);

        expect(result.confidence).toBe(0);
        expect(result.pageCount).toBe(0);
      });

      it('fails (so the message is retried, then dead-lettered) for an empty file', async () => {
        const filePath = await writeFixture('vazio.pdf', Buffer.alloc(0));

        await expect(service.processDocument(filePath, PDF)).rejects.toThrow();
      });
    });

    describe('DOCX', () => {
      it('extracts the raw text of every paragraph', async () => {
        const filePath = await writeFixture(
          'aditivo.docx',
          buildDocx([
            'Termo aditivo nº 3',
            'Vigência: de 01/02/2099 a 31/01/2100.',
            'São Paulo, 1º de janeiro de 2099.',
          ]),
        );

        const result = await service.processDocument(filePath, DOCX);

        expect(result.text.split(/\n+/)).toEqual([
          'Termo aditivo nº 3',
          'Vigência: de 01/02/2099 a 31/01/2100.',
          'São Paulo, 1º de janeiro de 2099.',
        ]);
        expect(result).toMatchObject({ confidence: 100, pageCount: 1 });
        expect(createWorker).not.toHaveBeenCalled();
      });

      it('fails for a corrupt DOCX', async () => {
        const filePath = await writeFixture(
          'quebrado.docx',
          Buffer.from('not a zip'),
        );

        await expect(service.processDocument(filePath, DOCX)).rejects.toThrow();
      });
    });

    it('reads a UTF-8 text file as is (trimmed)', async () => {
      const filePath = await writeFixture(
        'nota.txt',
        '\n  Válido até 30/06/2099 — renovação automática.  \n',
      );

      const result = await service.processDocument(filePath, 'text/plain');

      expect(result).toMatchObject({
        text: 'Válido até 30/06/2099 — renovação automática.',
        confidence: 100,
        pageCount: 1,
      });
    });

    it('sends images to Tesseract', async () => {
      const filePath = await writeFixture('foto.jpg', Buffer.from([0xff]));

      const result = await service.processDocument(filePath, 'image/jpeg');

      expect(scheduler.addJob).toHaveBeenCalledWith('recognize', filePath);
      expect(result).toMatchObject({
        text: 'texto',
        confidence: 91,
        pageCount: 1,
        ocrPages: 1, // went through OCR: billed
      });
    });

    it('rejects unsupported types without touching the file', async () => {
      await expect(
        service.processDocument('/nao/existe.zip', 'application/zip'),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.documents.ocrUnsupportedType',
      });
      expect(createWorker).not.toHaveBeenCalled();
    });
  });
});
