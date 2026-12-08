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
  ) {}

  @DoceraSubscribe({
    exchange: DOCUMENT_EXCHANGE,
    routingKey: 'document.version.created',
    queue: 'document.version.created',
  })
  public async execute(
    params: DocumentVersionCreatedPublisherParams,
  ): Promise<Response> {
    return this.sequelize.transaction(async (transaction) => {
      return this.processDocument(params, transaction);
    });
  }

  private async processDocument(
    params: DocumentVersionCreatedPublisherParams,
    transaction: Transaction,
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

    // At-least-once delivery: the row only exists if a previous delivery
    // committed (a failed one rolls back), so this version is already done.
    const existing = await this.documentContentModel.findOne({
      attributes: ['id'],
      where: { documentVersionId: version.id },
      transaction,
    });

    if (existing) {
      this.logger.debug(
        `Conteúdo da versão ${version.id} já extraído; mensagem repetida ignorada`,
      );
      return;
    }

    await this.documentContentModel.create(
      {
        documentVersionId: version.id,
        ocrStatus: OcrStatus.PENDING,
      },
      { transaction },
    );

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
