import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../tests/utils/createTestModule';
import {
  buildScannedPdf,
  buildTextPdf,
  loadPdfjsWorkerForJest,
} from '../../../../../tests/helpers/document-files';
import {
  createInMemoryS3,
  createOcrScenario,
  createStripeMeterStub,
} from '../../../../../tests/helpers/document-intelligence';
import DocumentContent from '../../../../database/models/document-content.model';
import { OcrStatus } from '../../../../shared/enums/ocr-status.enum';
import { CalculateStorageUseCase } from '../../../storage/useCases/calculate-storage.useCase';
import { GetFileUseCase } from '../../../storage/useCases/getFile.useCase';
import { GetPendingDatesCountUseCase } from '../documents/useCases/suggested-dates/get-pending-dates-count.useCase';
import { ListSuggestedDatesUseCase } from '../documents/useCases/suggested-dates/list-suggested-dates.useCase';
import { CheckProductActiveUseCase } from '../products/useCases/check-product-active.useCase';
import { ReportOcrPagesToStripeUseCase } from '../stripe/useCases/reportOcrToStripe.useCase';
import { DocumentContentExtractedPublisher } from './events/documentContentExtracted.publisher';
import { DocumentSuggestedDateCreatedPublisher } from './events/documentSuggestedDateCreated.publisher';
import { ExtractDocumentContentListener } from './events/extractDocumentContent.listener';
import { ExtractRelevantDatesListener } from './events/extractRelevantDates.lisneter';
import { TesseractOcrService } from './services/tesseract-ocr.service';
import { ExtractDocumentDatesUseCase } from './useCases/extract-document-dates.useCase';
import { ParseTextDatesUseCase } from './useCases/parse-text-dates.useCase';
import { ProcessDocumentOcrUseCase } from './useCases/process-document-ocr.useCase';
import { TrackOcrUsageUseCase } from './useCases/track-ocr-usage.useCase';

/**
 * Journey: a document version is uploaded ("document.version.created") →
 * its file is downloaded and its text extracted → "document.content.extracted"
 * → dates are suggested → the document's suggested dates are listed, only
 * within its organization.
 *
 * Every provider is real (pdf-parse on generated PDFs, the DB, the
 * listeners); only the network edges are stubs: S3 serves bytes, Stripe
 * records meter events, and RabbitMQ is replaced by handing each published
 * message to the listener that consumes it.
 */
describe('Document intelligence journey', () => {
  let module: TestingModule;
  let amqp: jest.Mocked<AmqpConnection>;
  let extractContentListener: ExtractDocumentContentListener;
  let extractDatesListener: ExtractRelevantDatesListener;
  let listSuggestedDates: ListSuggestedDatesUseCase;
  let pendingCount: GetPendingDatesCountUseCase;
  const s3 = createInMemoryS3();
  const stripe = createStripeMeterStub();

  /** Messages published for this version on `routingKey`. */
  const published = (routingKey: string, documentVersionId: string) =>
    amqp.publish.mock.calls
      .filter(
        ([, key, message]) =>
          key === routingKey &&
          (message as { documentVersionId: string }).documentVersionId ===
            documentVersionId,
      )
      .map(([, , message]) => message as any);

  /** Upload event → content extraction → (published) → date extraction. */
  const deliverUpload = async (
    scenario: Awaited<ReturnType<typeof createOcrScenario>>,
  ) => {
    const ack = await extractContentListener.execute({
      documentVersionId: scenario.version.id,
      storageFileId: scenario.storageFile.id,
      organizationId: scenario.organization.id,
      mimeType: scenario.mimeType,
    });

    for (const message of published(
      'document.content.extracted',
      scenario.version.id,
    )) {
      await extractDatesListener.execute(message);
    }

    return ack;
  };

  beforeAll(async () => {
    loadPdfjsWorkerForJest();

    module = await createTestModuleBuilder({
      providers: [
        ExtractDocumentContentListener,
        CheckProductActiveUseCase,
        ProcessDocumentOcrUseCase,
        TesseractOcrService,
        TrackOcrUsageUseCase,
        ReportOcrPagesToStripeUseCase,
        CalculateStorageUseCase,
        GetFileUseCase,
        DocumentContentExtractedPublisher,
        ExtractRelevantDatesListener,
        ExtractDocumentDatesUseCase,
        ParseTextDatesUseCase,
        DocumentSuggestedDateCreatedPublisher,
        ListSuggestedDatesUseCase,
        GetPendingDatesCountUseCase,
      ],
    })
      .overrideProvider('S3_CLIENT')
      .useValue(s3.client)
      .overrideProvider('STRIPE_CLIENT')
      .useValue(stripe)
      .compile();

    amqp = module.get(AmqpConnection);
    extractContentListener = module.get(ExtractDocumentContentListener);
    extractDatesListener = module.get(ExtractRelevantDatesListener);
    listSuggestedDates = module.get(ListSuggestedDatesUseCase);
    pendingCount = module.get(GetPendingDatesCountUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  it('suggests the dates of an uploaded contract, visible only in its organization', async () => {
    const scenario = await createOcrScenario();
    const otherOrg = await createOcrScenario();
    s3.put(
      scenario.storageFile.key,
      await buildTextPdf([
        [
          'CONTRATO DE LOCAÇÃO COMERCIAL',
          'Locador: ACME Imóveis Ltda, CNPJ 12.345.678/0001-90.',
          'Locatário: João da Silva, CPF 123.456.789-10.',
          'Assinado em São Paulo, 05/01/2020.',
        ],
        [
          'Cláusula 3ª. O aluguel vence todo dia 10; a primeira parcela',
          'deverá ser paga até 10/02/2099.',
          'Cláusula 9ª. Vigência de 01/02/2099 a 31/01/2100.',
          'O seguro tem validade até 15 de março de 2100.',
        ],
      ]),
    );

    expect(await deliverUpload(scenario)).toBeUndefined();

    // Content extracted from the text layer
    const content = await DocumentContent.findOne({
      where: { documentVersionId: scenario.version.id },
    });
    expect(content!.ocrStatus).toBe(OcrStatus.COMPLETED);
    expect(content!.pageCount).toBe(2);
    expect(content!.extractedText).toContain('CONTRATO DE LOCAÇÃO COMERCIAL');

    // Two pages billed, once
    const meterEvents = stripe.billing.meterEvents.create.mock.calls
      .map(([params]) => params as any)
      .filter(
        (p) => p.payload.stripe_customer_id === scenario.stripeCustomerId,
      );
    expect(meterEvents).toHaveLength(1);
    expect(meterEvents[0].payload.value).toBe('2');

    // Suggested dates, as the document page lists them
    const suggestions = await listSuggestedDates.execute({
      organizationId: scenario.organization.id,
      documentId: scenario.document.id,
    });
    expect(suggestions.map((s) => s.suggestedDate)).toEqual([
      '2099-02-01',
      '2099-02-10',
      '2100-01-31',
      '2100-03-15',
    ]);
    expect(
      suggestions.find((s) => s.suggestedDate === '2100-03-15')!
        .labelSuggestion,
    ).toBe('Validade');
    expect(
      await pendingCount.execute({
        organizationId: scenario.organization.id,
        documentId: scenario.document.id,
      }),
    ).toEqual({ count: 4 });
    expect(
      published('document.date.suggested.created', scenario.version.id),
    ).toEqual([
      {
        organizationId: scenario.organization.id,
        documentId: scenario.document.id,
        documentVersionId: scenario.version.id,
        datesCount: 4,
      },
    ]);

    // Another organization cannot see them through its own URL
    expect(
      await listSuggestedDates.execute({
        organizationId: otherOrg.organization.id,
        documentId: scenario.document.id,
      }),
    ).toEqual([]);
    expect(
      await pendingCount.execute({
        organizationId: otherOrg.organization.id,
        documentId: scenario.document.id,
      }),
    ).toEqual({ count: 0 });
    // ...and its own document got nothing
    expect(
      await listSuggestedDates.execute({
        organizationId: otherOrg.organization.id,
        documentId: otherOrg.document.id,
      }),
    ).toEqual([]);

    // A repeated "content extracted" delivery changes nothing
    await extractDatesListener.execute({
      documentVersionId: scenario.version.id,
      organizationId: scenario.organization.id,
    });
    expect(
      await listSuggestedDates.execute({
        organizationId: scenario.organization.id,
        documentId: scenario.document.id,
      }),
    ).toHaveLength(4);
  });

  it('marks a scanned PDF as not extracted and suggests no dates from it', async () => {
    const scenario = await createOcrScenario();
    s3.put(scenario.storageFile.key, await buildScannedPdf(8));

    expect(await deliverUpload(scenario)).toBeUndefined();

    const content = await DocumentContent.findOne({
      where: { documentVersionId: scenario.version.id },
    });
    expect(content!.ocrStatus).toBe(OcrStatus.COMPLETED);
    expect(content!.pageCount).toBe(8);
    expect(Number(content!.ocrConfidence)).toBe(0);
    expect(
      await listSuggestedDates.execute({
        organizationId: scenario.organization.id,
        documentId: scenario.document.id,
      }),
    ).toEqual([]);
  });

  it('a failed extraction is recorded as FAILED, and the retried message completes it once', async () => {
    const scenario = await createOcrScenario();
    // First delivery: the file is not in storage (yet)
    await expect(deliverUpload(scenario)).rejects.toThrow(
      'The specified key does not exist.',
    );

    expect(
      await DocumentContent.findOne({
        where: { documentVersionId: scenario.version.id },
      }),
    ).toMatchObject({
      ocrStatus: OcrStatus.FAILED,
      errorMessage: 'The specified key does not exist.',
    });
    expect(stripe.billing.meterEvents.create).not.toHaveBeenCalled();

    // The retry (same message) processes the FAILED row again
    s3.put(
      scenario.storageFile.key,
      await buildTextPdf([['Vencimento: 10/02/2099 '.repeat(10)]]),
    );
    expect(await deliverUpload(scenario)).toBeUndefined();

    const rows = await DocumentContent.findAll({
      where: { documentVersionId: scenario.version.id },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      ocrStatus: OcrStatus.COMPLETED,
      errorMessage: null,
    });
    expect(stripe.billing.meterEvents.create).toHaveBeenCalledTimes(1);
    expect(
      published('document.content.extracted', scenario.version.id),
    ).toHaveLength(1);

    // A later redelivery leaves the completed version alone
    expect(await deliverUpload(scenario)).toBeUndefined();
    expect(stripe.billing.meterEvents.create).toHaveBeenCalledTimes(1);
  });

  it('free trial over (read-only org): the upload is acknowledged, nothing is extracted or billed', async () => {
    const scenario = await createOcrScenario({
      stripe: false,
      trialExpired: true,
    });
    s3.put(
      scenario.storageFile.key,
      await buildTextPdf([['Vencimento: 10/02/2099 '.repeat(10)]]),
    );

    expect(await deliverUpload(scenario)).toBeUndefined();

    expect(s3.client.send).not.toHaveBeenCalled();
    expect(
      await DocumentContent.findOne({
        where: { documentVersionId: scenario.version.id },
      }),
    ).toBeNull();
    expect(stripe.billing.meterEvents.create).not.toHaveBeenCalled();
    expect(
      published('document.content.extracted', scenario.version.id),
    ).toEqual([]);
  });

  it('free trial still running: extracted (and recorded locally, not billed in Stripe)', async () => {
    const scenario = await createOcrScenario({ stripe: false });
    s3.put(
      scenario.storageFile.key,
      await buildTextPdf([['Vencimento: 10/02/2099 '.repeat(10)]]),
    );

    expect(await deliverUpload(scenario)).toBeUndefined();

    expect(
      await DocumentContent.findOne({
        where: { documentVersionId: scenario.version.id },
      }),
    ).toMatchObject({ ocrStatus: OcrStatus.COMPLETED });
    expect(stripe.billing.meterEvents.create).not.toHaveBeenCalled();
  });

  it('does nothing for an organization without document intelligence', async () => {
    const scenario = await createOcrScenario({ intelligence: false });
    s3.put(
      scenario.storageFile.key,
      await buildTextPdf([['Vencimento: 10/02/2099 '.repeat(10)]]),
    );

    await deliverUpload(scenario);

    expect(s3.client.send).not.toHaveBeenCalled();
    expect(
      await DocumentContent.findOne({
        where: { documentVersionId: scenario.version.id },
      }),
    ).toBeNull();
    expect(stripe.billing.meterEvents.create).not.toHaveBeenCalled();
    expect(
      published('document.content.extracted', scenario.version.id),
    ).toEqual([]);
  });
});
