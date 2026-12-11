import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { SignatureBatch } from '../../../../../database/models/signature-batch.model';
import {
  SignatureRequest,
  SignatureFlowType,
} from '../../../../../database/models/signature-request.model';
import { Locale } from '@doc-era/i18n';
import { CreateSignatureRequestUseCase } from './create-signature-request.useCase';

type SignerInput = {
  userId?: string;
  customerId?: string;
  email: string;
  name: string;
  isExternal: boolean;
  order: number;
  language?: Locale;
  // Note: No signature position fields for batch signatures
};

type BatchDocumentInput = {
  documentId: string;
  documentVersionId: string;
  pdfPassword?: string;
};

type Params = {
  organizationId: string;
  documents: BatchDocumentInput[];
  signers: SignerInput[];
  flowType: SignatureFlowType;
  message?: string;
  expiresAt?: Date;
  requestedByUserId: string;
};

type Response = {
  batch: {
    id: string;
    organizationId: string;
    createdByUserId: string;
    totalDocuments: number;
    createdAt: Date;
  };
  signatureRequests: Array<{
    id: string;
    documentId: string;
    documentVersionId: string;
    batchId: string;
  }>;
};

@Injectable()
export class CreateSignatureBatchUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(CreateSignatureBatchUseCase.name);

  constructor(
    @InjectModel(SignatureBatch)
    private readonly signatureBatchModel: typeof SignatureBatch,
    @InjectModel(SignatureRequest)
    private readonly signatureRequestModel: typeof SignatureRequest,
    private readonly createSignatureRequestUseCase: CreateSignatureRequestUseCase,
    private readonly sequelize: Sequelize,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const {
      organizationId,
      documents,
      signers,
      flowType,
      message,
      expiresAt,
      requestedByUserId,
    } = params;

    // Validate inputs
    if (!documents || documents.length === 0) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.documentsRequired',
      );
    }

    if (!signers || signers.length === 0) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.signersRequired',
      );
    }

    // Validate signers don't have positioning info (batch signatures only use validation page)
    for (const signer of signers) {
      if ('signaturePosition' in signer) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.signing.batchNoCustomPosition',
        );
      }
    }

    this.logger.log(
      `Creating signature batch for ${documents.length} document(s) in organization ${organizationId}`,
    );

    // Create the batch record first
    const batch = await this.signatureBatchModel.create(
      {
        organizationId,
        createdByUserId: requestedByUserId,
        totalDocuments: documents.length,
        metadata: {
          documentIds: documents.map((d) => d.documentId),
          flowType,
          signersCount: signers.length,
        },
      },
      { transaction },
    );

    this.logger.debug(`Created batch with ID: ${batch.id}`);

    // Create signature request for each document
    const signatureRequests: Response['signatureRequests'] = [];

    for (const document of documents) {
      try {
        this.logger.debug(
          `Creating signature request for document ${document.documentId}, version ${document.documentVersionId}`,
        );

        const signatureRequest =
          await this.createSignatureRequestUseCase.execute(
            {
              organizationId,
              documentVersionId: document.documentVersionId,
              flowType,
              signers,
              message,
              pdfPassword: document.pdfPassword,
              expiresAt,
              requestedByUserId,
              batchId: batch.id,
            },
            transaction,
          );

        signatureRequests.push({
          id: signatureRequest.id,
          documentId: signatureRequest.documentId,
          documentVersionId: signatureRequest.documentVersionId,
          batchId: batch.id,
        });

        this.logger.debug(
          `Successfully created signature request ${signatureRequest.id} for document ${document.documentId}`,
        );
      } catch (error) {
        this.logger.error(
          `Failed to create signature request for document ${document.documentId}: ${error.message}`,
        );
        // Transaction will automatically rollback, and the error will propagate
        throw error;
      }
    }

    this.logger.log(
      `Successfully created batch ${batch.id} with ${signatureRequests.length} signature request(s)`,
    );

    return {
      batch: {
        id: batch.id,
        organizationId: batch.organizationId,
        createdByUserId: batch.createdByUserId,
        totalDocuments: batch.totalDocuments,
        createdAt: batch.createdAt,
      },
      signatureRequests,
    };
  }
}
