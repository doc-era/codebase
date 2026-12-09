import { Nack } from '@golevelup/nestjs-rabbitmq';
import { DoceraSubscribe } from '../../../../events/docera-subscribe.decorator';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { DocumentVersionCreatedPublisherParams } from '../../documents/events/documentVersionCreated.publisher';
import { DOCUMENT_EXCHANGE } from '../../../../events/exchanges';
import { Document } from '../../../../../database/models/document.model';
import { InjectModel } from '@nestjs/sequelize';
import { Logger } from '@nestjs/common';
import { CheckProductActiveUseCase } from '../../products/useCases/check-product-active.useCase';
import DocumentContent from '../../../../../database/models/document-content.model';
import { DocumentVersion } from '../../../../../database/models/document-version.model';
import { OcrStatus } from '../../../../../shared/enums/ocr-status.enum';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { ProcessDocumentOcrUseCase } from '../useCases/process-document-ocr.useCase';
import Subscription from '../../../../../database/models/subscription.model';
import { evaluateSubscriptionAccess } from '../../subscriptions/subscription-access';

type Response = Nack | undefined | void;

export class ExtractDocumentContentListener
  implements IUseCase<DocumentVersionCreatedPublisherParams, Response>
{
  private readonly logger = new Logger(ExtractDocumentContentListener.name);

  constructor(
    @InjectModel(DocumentVersion)
    private readonly versionModel: typeof DocumentVersion,
    @InjectModel(DocumentContent)
    private readonly documentContentModel: typeof DocumentContent,
    private readonly checkProductActiveUseCase: CheckProductActiveUseCase,
    private readonly sequelize: Sequelize,
    private readonly processDocumentOcrUseCase: ProcessDocumentOcrUseCase,
    @InjectModel(Subscription)
    private readonly subscriptionModel: typeof Subscription,
  ) {}

  @DoceraSubscribe({
    exchange: DOCUMENT_EXCHANGE,
    routingKey: 'document.version.created',
    queue: 'document.version.created',
  })
  public async execute(
    params: DocumentVersionCreatedPublisherParams,
  ): Promise<Response> {
    const attempt = { extracting: false };
    try {
      return await this.sequelize.transaction(async (transaction) => {
        return this.processDocument(params, transaction, attempt);
      });
    } catch (error) {
      // The transaction (content row included) was rolled back: record the
      // failure after it, so the FAILED status and its reason are kept. The
      // message is still retried (and then dead-lettered), and a retry
      // processes a FAILED row again.
      if (attempt.extracting) {
        await this.recordFailure(params.documentVersionId, error);
      }
      throw error;
    }
  }

  private async recordFailure(documentVersionId: string, error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    try {
      const [content, created] = await this.documentContentModel.findOrCreate({
        where: { documentVersionId },
        defaults: {
          documentVersionId,
          ocrStatus: OcrStatus.FAILED,
          errorMessage,
        },
      });
      // A concurrent delivery may have completed it meanwhile
      if (!created && content.ocrStatus !== OcrStatus.COMPLETED) {
        await content.update({ ocrStatus: OcrStatus.FAILED, errorMessage });
      }
    } catch (recordError) {
      this.logger.error(
        `Falha ao registrar erro de extração da versão ${documentVersionId}: ${recordError}`,
      );
    }
  }

  private async processDocument(
    params: DocumentVersionCreatedPublisherParams,
    transaction: Transaction,
    attempt: { extracting: boolean },
  ): Promise<Response> {
    const version = await this.versionModel.findOne({
      attributes: ['id', 'documentId'],
      include: [
        {
          model: Document,
          attributes: ['id', 'organizationId'],
          as: 'document',
        },
      ],
      where: { id: params.documentVersionId },
      transaction,
    });

    if (!version) {
      this.logger.debug(`Versão ${params.documentVersionId} não encontrada`);
      return new Nack(false);
    }

    const hasIntelligence = await this.checkProductActiveUseCase.execute(
      {
        organizationId: version.document.organizationId,
        productSlug: 'document-intelligence',
      },
      transaction,
    );

    if (!hasIntelligence) {
      this.logger.debug(
        `Organização ${version.document.organizationId} não tem produto de inteligência ativo`,
      );
      return new Nack();
    }

    // A read-only organization (free trial over) gets no new billable work.
    // Acknowledged, not retried: the version stays without extracted text.
    const subscription = await this.subscriptionModel.findOne({
      attributes: ['status', 'trialEndsAt', 'paymentProvider'],
      where: { organizationId: version.document.organizationId },
      transaction,
    });
    if (subscription && !evaluateSubscriptionAccess(subscription).hasAccess) {
      this.logger.debug(
        `Organização ${version.document.organizationId} somente leitura; extração ignorada`,
      );
      return;
    }

    // At-least-once delivery: a row committed by a previous delivery means
    // this version is done, unless that delivery failed (FAILED is recorded
    // after its rollback), in which case it is processed again.
    const existing = await this.documentContentModel.findOne({
      attributes: ['id', 'ocrStatus'],
      where: { documentVersionId: version.id },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (existing && existing.ocrStatus !== OcrStatus.FAILED) {
      this.logger.debug(
        `Conteúdo da versão ${version.id} já extraído; mensagem repetida ignorada`,
      );
      return;
    }

    if (existing) {
      await existing.update(
        { ocrStatus: OcrStatus.PENDING, errorMessage: null },
        { transaction },
      );
    } else {
      await this.documentContentModel.create(
        {
          documentVersionId: version.id,
          ocrStatus: OcrStatus.PENDING,
        },
        { transaction },
      );
    }

    attempt.extracting = true;

    await this.processDocumentOcrUseCase.execute(
      {
        documentVersionId: version.id,
        storageFileId: params.storageFileId,
        organizationId: version.document.organizationId,
        mimeType: params.mimeType,
      },
      transaction,
    );
  }
}
