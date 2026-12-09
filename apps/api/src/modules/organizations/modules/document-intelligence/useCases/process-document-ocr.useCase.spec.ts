import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import { NotFoundException } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import { existsSync } from 'fs';
import { dirname } from 'path';
import { Sequelize } from 'sequelize-typescript';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { createDocumentContent } from '../../../../../../tests/factories/documentContent.factory';
import {
  buildDocx,
  buildEncryptedPdf,
  buildScannedPdf,
  buildTextPdf,
  loadPdfjsWorkerForJest,
} from '../../../../../../tests/helpers/document-files';
import {
  createInMemoryS3,
  createOcrScenario,
  createStripeMeterStub,
} from '../../../../../../tests/helpers/document-intelligence';
import DocumentContent from '../../../../../database/models/document-content.model';
import OcrUsageRecord from '../../../../../database/models/ocr-usage-record.model';
import { OcrStatus } from '../../../../../shared/enums/ocr-status.enum';
import { CalculateStorageUseCase } from '../../../../storage/useCases/calculate-storage.useCase';
import { GetFileUseCase } from '../../../../storage/useCases/getFile.useCase';
import { ReportOcrPagesToStripeUseCase } from '../../stripe/useCases/reportOcrToStripe.useCase';
import { DOCUMENT_EXCHANGE } from '../../../../events/exchanges';
import { DocumentContentExtractedPublisher } from '../events/documentContentExtracted.publisher';
import { TesseractOcrService } from '../services/tesseract-ocr.service';
import { ProcessDocumentOcrUseCase } from './process-document-ocr.useCase';
import { TrackOcrUsageUseCase } from './track-ocr-usage.useCase';

/**
 * Real pipeline from a stored file to saved text and billed pages: real
 * pdf-parse/mammoth on generated files, the real DB, and stubs only at the
 * network edges (S3 serves the bytes, Stripe records meter events, RabbitMQ
 * records publishes).
 */
/** As a DATEONLY column reads back (the DB stores timestamps in UTC). */
const dateOnly = (date: Date) => date.toISOString().slice(0, 10);

describe('ProcessDocumentOcrUseCase', () => {
  const DOCX =
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

  let module: TestingModule;
  let useCase: ProcessDocumentOcrUseCase;
  let sequelize: Sequelize;
  let getFileUseCase: GetFileUseCase;
  let amqp: jest.Mocked<AmqpConnection>;
  const s3 = createInMemoryS3();
  const stripe = createStripeMeterStub();

  const contentExtractedPublishes = (documentVersionId: string) =>
    amqp.publish.mock.calls
      .filter(
        ([, routingKey, message]) =>
          routingKey === 'document.content.extracted' &&
          (message as { documentVersionId: string }).documentVersionId ===
            documentVersionId,
      )
      // Exchange, routing key and body (not the AMQP properties)
      .map(([exchange, routingKey, message]) => [
        exchange,
        routingKey,
        message,
      ]);

  const meterEventsFor = (stripeCustomerId: string) =>
    stripe.billing.meterEvents.create.mock.calls
      .map(([params]) => params as any)
      .filter((p) => p.payload.stripe_customer_id === stripeCustomerId);

  /** A scenario whose stored file is a digital PDF with `pages` pages. */
  const pdfScenario = async (
    pages = 2,
    options: Parameters<typeof createOcrScenario>[0] = {},
  ) => {
    const scenario = await createOcrScenario(options);
    s3.put(
      scenario.storageFile.key,
      await buildTextPdf(
        Array.from({ length: pages }, (_, i) => [
          `CONTRATO DE LOCAÇÃO — página ${i + 1}`,
          'O locatário pagará o aluguel mensal até o quinto dia útil.',
          `Vencimento da parcela ${i + 1}: 10/0${i + 1}/2099`,
        ]),
      ),
    );
    await createDocumentContent({
      data: { documentVersionId: scenario.version.id },
    });
    return scenario;
  };

  /**
   * A scenario whose stored file is an image: its text only comes out
   * through OCR (Tesseract, stubbed at its scheduler), so it is billed.
   */
  const imageScenario = async (
    options: Parameters<typeof createOcrScenario>[0] = {},
  ) => {
    const scenario = await createOcrScenario({
      mimeType: 'image/png',
      originalFilename: 'recibo-digitalizado.png',
      ...options,
    });
    s3.put(scenario.storageFile.key, Buffer.from('fake png bytes'));
    await createDocumentContent({
      data: { documentVersionId: scenario.version.id },
    });
    return scenario;
  };

  const run = (scenario: Awaited<ReturnType<typeof pdfScenario>>) =>
    useCase.execute({
      documentVersionId: scenario.version.id,
      storageFileId: scenario.storageFile.id,
      organizationId: scenario.organization.id,
      mimeType: scenario.mimeType,
    });

  const contentOf = (documentVersionId: string) =>
    DocumentContent.findOne({ where: { documentVersionId } });
  const usageOf = (documentVersionId: string) =>
    OcrUsageRecord.findAll({ where: { documentVersionId } });

  beforeAll(async () => {
    loadPdfjsWorkerForJest();

    module = await createTestModuleBuilder({
      providers: [
        ProcessDocumentOcrUseCase,
        TesseractOcrService,
        TrackOcrUsageUseCase,
        ReportOcrPagesToStripeUseCase,
        CalculateStorageUseCase,
        GetFileUseCase,
        DocumentContentExtractedPublisher,
      ],
    })
      .overrideProvider('S3_CLIENT')
      .useValue(s3.client)
      .overrideProvider('STRIPE_CLIENT')
      .useValue(stripe)
      .compile();

    useCase = module.get(ProcessDocumentOcrUseCase);
    sequelize = module.get(Sequelize);
    getFileUseCase = module.get(GetFileUseCase);
    amqp = module.get(AmqpConnection);
  });

  afterAll(async () => {
    await module.close();
  });

  // Each test (spies are restored after every test, see setupAfterEnv)
  beforeEach(() => {
    // Tesseract would download its language data from a CDN
    jest
      .spyOn(module.get(TesseractOcrService) as any, 'getScheduler')
      .mockResolvedValue({
        addJob: async () => ({
          data: {
            text: 'RECIBO digitalizado — Vencimento: 10/02/2099',
            confidence: 87,
          },
        }),
        terminate: async () => undefined,
      });
  });

  describe('digital PDF', () => {
    it('saves the text read from its text layer, bills nothing (no OCR ran) and announces the extraction after commit', async () => {
      const scenario = await pdfScenario(2);
      const download = jest.spyOn(getFileUseCase, 'downloadToTempFile');

      await run(scenario);

      const content = await contentOf(scenario.version.id);
      expect(content!.ocrStatus).toBe(OcrStatus.COMPLETED);
      expect(content!.extractedText).toContain('CONTRATO DE LOCAÇÃO');
      expect(content!.extractedText).toContain('Vencimento da parcela 2');
      expect(content!.pageCount).toBe(2);
      expect(Number(content!.ocrConfidence)).toBe(100);
      expect(content!.errorMessage).toBeNull();

      // Not OCR: neither billed nor counted as OCR usage
      expect(await usageOf(scenario.version.id)).toHaveLength(0);
      expect(meterEventsFor(scenario.stripeCustomerId)).toHaveLength(0);

      expect(contentExtractedPublishes(scenario.version.id)).toEqual([
        [
          DOCUMENT_EXCHANGE,
          'document.content.extracted',
          {
            documentVersionId: scenario.version.id,
            organizationId: scenario.organization.id,
          },
        ],
      ]);

      // The downloaded copy is removed
      const tempFile = await download.mock.results[0].value;
      expect(existsSync(tempFile.path)).toBe(false);
      expect(existsSync(dirname(tempFile.path))).toBe(false);
    });

    it('keeps the file extension for the temp copy', async () => {
      const scenario = await pdfScenario(1);
      const download = jest.spyOn(getFileUseCase, 'downloadToTempFile');

      await run(scenario);

      expect(download).toHaveBeenCalledWith(scenario.storageFile.key, {
        extension: '.pdf',
      });
    });
  });

  describe('image (text only through OCR)', () => {
    it('bills its page once, records the usage and announces the extraction', async () => {
      const scenario = await imageScenario();

      await run(scenario);

      const content = await contentOf(scenario.version.id);
      expect(content!.ocrStatus).toBe(OcrStatus.COMPLETED);
      expect(content!.extractedText).toBe(
        'RECIBO digitalizado — Vencimento: 10/02/2099',
      );

      const usage = await usageOf(scenario.version.id);
      expect(usage).toHaveLength(1);
      expect(usage[0]).toMatchObject({
        organizationId: scenario.organization.id,
        pageCount: 1,
        syncedToStripe: true,
        billingPeriodStart: '2026-12-01',
        billingPeriodEnd: '2027-01-01',
      });
      const meterEvents = meterEventsFor(scenario.stripeCustomerId);
      expect(meterEvents).toHaveLength(1);
      expect(meterEvents[0]).toMatchObject({
        event_name: 'ocr_pages_processed',
        payload: {
          stripe_customer_id: scenario.stripeCustomerId,
          value: '1',
        },
      });
      expect(contentExtractedPublishes(scenario.version.id)).toHaveLength(1);
    });
  });

  it('extracts a DOCX', async () => {
    const scenario = await createOcrScenario({
      mimeType: DOCX,
      originalFilename: 'aditivo.docx',
    });
    s3.put(
      scenario.storageFile.key,
      buildDocx(['Termo aditivo', 'Validade: 30/06/2099']),
    );
    await createDocumentContent({
      data: { documentVersionId: scenario.version.id },
    });

    await run(scenario);

    const content = await contentOf(scenario.version.id);
    expect(content!.ocrStatus).toBe(OcrStatus.COMPLETED);
    expect(content!.extractedText).toBe(
      'Termo aditivo\n\nValidade: 30/06/2099',
    );
    // Read directly, no OCR: not billed
    expect(meterEventsFor(scenario.stripeCustomerId)).toHaveLength(0);
    expect(await usageOf(scenario.version.id)).toHaveLength(0);
  });

  describe('nothing to bill when no text was extracted', () => {
    const storedScenario = async (file: Buffer) => {
      const scenario = await createOcrScenario();
      s3.put(scenario.storageFile.key, file);
      await createDocumentContent({
        data: { documentVersionId: scenario.version.id },
      });
      return scenario;
    };

    it('scanned PDF (OCR of PDFs not implemented): placeholder saved, pages not billed', async () => {
      const scenario = await storedScenario(await buildScannedPdf(3));

      await run(scenario);

      const content = await contentOf(scenario.version.id);
      expect(content!.ocrStatus).toBe(OcrStatus.COMPLETED);
      expect(content!.pageCount).toBe(3);
      expect(Number(content!.ocrConfidence)).toBe(0);
      expect(meterEventsFor(scenario.stripeCustomerId)).toHaveLength(0);
      expect(await usageOf(scenario.version.id)).toHaveLength(0);
    });

    it('password-protected PDF: no meter event (not even with value 0)', async () => {
      const scenario = await storedScenario(await buildEncryptedPdf());

      await run(scenario);

      expect((await contentOf(scenario.version.id))!.ocrStatus).toBe(
        OcrStatus.COMPLETED,
      );
      expect(meterEventsFor(scenario.stripeCustomerId)).toHaveLength(0);
      expect(await usageOf(scenario.version.id)).toHaveLength(0);
    });
  });

  describe('billing once per document version', () => {
    it('does not bill again when the same version is processed twice (redelivery)', async () => {
      const scenario = await imageScenario();

      await run(scenario);
      await run(scenario);

      expect(meterEventsFor(scenario.stripeCustomerId)).toHaveLength(1);
      expect(await usageOf(scenario.version.id)).toHaveLength(1);
    });

    it('tags the meter event with the version, so Stripe drops a retried report', async () => {
      // If the transaction rolls back after Stripe accepted the event, the
      // retry reports again: the identifier lets Stripe deduplicate it.
      const scenario = await imageScenario();

      await run(scenario);

      const [event] = meterEventsFor(scenario.stripeCustomerId);
      expect(event.identifier).toBe(`ocr-pages-${scenario.version.id}`);
    });

    it('rolls back the text and the usage record when Stripe rejects the report', async () => {
      const scenario = await imageScenario();
      stripe.billing.meterEvents.create.mockRejectedValueOnce(
        new Error('Stripe is down'),
      );

      await expect(run(scenario)).rejects.toThrow();

      const content = await contentOf(scenario.version.id);
      expect(content!.extractedText).toBeNull();
      // The failure itself is kept (written after the rollback)
      expect(content!.ocrStatus).toBe(OcrStatus.FAILED);
      expect(content!.errorMessage).toBeTruthy();
      expect(await usageOf(scenario.version.id)).toHaveLength(0);
      expect(contentExtractedPublishes(scenario.version.id)).toHaveLength(0);

      // The retry then succeeds and bills once
      await run(scenario);
      expect(await contentOf(scenario.version.id)).toMatchObject({
        ocrStatus: OcrStatus.COMPLETED,
        errorMessage: null,
      });
      expect(await usageOf(scenario.version.id)).toHaveLength(1);
      expect(contentExtractedPublishes(scenario.version.id)).toHaveLength(1);
    });
  });

  it('extracts without billing when the organization has no subscription', async () => {
    const scenario = await pdfScenario(2, { noSubscription: true });

    await run(scenario);

    const content = await contentOf(scenario.version.id);
    expect(content!.ocrStatus).toBe(OcrStatus.COMPLETED);
    expect(await usageOf(scenario.version.id)).toHaveLength(0);
    expect(stripe.billing.meterEvents.create).not.toHaveBeenCalled();
    expect(contentExtractedPublishes(scenario.version.id)).toHaveLength(1);
  });

  it('free trial (no Stripe subscription): extracts and records the pages locally, nothing sent to Stripe', async () => {
    const scenario = await imageScenario({ stripe: false });

    await run(scenario);

    const content = await contentOf(scenario.version.id);
    expect(content!.ocrStatus).toBe(OcrStatus.COMPLETED);
    expect(content!.extractedText).toContain('RECIBO');
    const usage = await usageOf(scenario.version.id);
    expect(usage).toHaveLength(1);
    expect(usage[0]).toMatchObject({
      organizationId: scenario.organization.id,
      pageCount: 1,
      syncedToStripe: false,
      // the trial is the billing period
      billingPeriodStart: dateOnly(scenario.trialStartsAt),
      billingPeriodEnd: dateOnly(scenario.trialEndsAt),
    });
    expect(stripe.billing.meterEvents.create).not.toHaveBeenCalled();
    expect(contentExtractedPublishes(scenario.version.id)).toHaveLength(1);

    // Processed again (redelivery): still one record, still nothing to Stripe
    await run(scenario);
    expect(await usageOf(scenario.version.id)).toHaveLength(1);
    expect(stripe.billing.meterEvents.create).not.toHaveBeenCalled();
  });

  it('does not announce the extraction when the caller transaction rolls back', async () => {
    const scenario = await pdfScenario(1);

    await expect(
      sequelize.transaction(async (transaction) => {
        await useCase.execute(
          {
            documentVersionId: scenario.version.id,
            storageFileId: scenario.storageFile.id,
            organizationId: scenario.organization.id,
            mimeType: scenario.mimeType,
          },
          transaction,
        );
        throw new Error('later step failed');
      }),
    ).rejects.toThrow('later step failed');

    expect(contentExtractedPublishes(scenario.version.id)).toHaveLength(0);
    expect(await usageOf(scenario.version.id)).toHaveLength(0);
  });

  describe('failures', () => {
    it('fails without downloading when the version has no content row', async () => {
      const scenario = await createOcrScenario();
      const download = jest.spyOn(getFileUseCase, 'downloadToTempFile');

      await expect(run(scenario)).rejects.toBeInstanceOf(NotFoundException);

      expect(download).not.toHaveBeenCalled();
      expect(stripe.billing.meterEvents.create).not.toHaveBeenCalled();
    });

    it('fails when the storage file does not exist', async () => {
      const scenario = await pdfScenario(1);

      await expect(
        useCase.execute({
          documentVersionId: scenario.version.id,
          storageFileId: '00000000-0000-4000-8000-000000000000',
          organizationId: scenario.organization.id,
          mimeType: scenario.mimeType,
        }),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(stripe.billing.meterEvents.create).not.toHaveBeenCalled();
      expect(contentExtractedPublishes(scenario.version.id)).toHaveLength(0);
    });

    it('fails without billing when the file is missing from storage', async () => {
      const scenario = await createOcrScenario();
      await createDocumentContent({
        data: { documentVersionId: scenario.version.id },
      });

      await expect(run(scenario)).rejects.toThrow(
        'The specified key does not exist.',
      );

      expect(await contentOf(scenario.version.id)).toMatchObject({
        ocrStatus: OcrStatus.FAILED,
        errorMessage: 'The specified key does not exist.',
      });
      expect(stripe.billing.meterEvents.create).not.toHaveBeenCalled();
      expect(await usageOf(scenario.version.id)).toHaveLength(0);
    });
  });
});
