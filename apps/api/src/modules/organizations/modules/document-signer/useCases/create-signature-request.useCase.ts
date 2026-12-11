import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import * as crypto from 'crypto';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import {
  SignatureRequest,
  SignatureRequestStatus,
  SignatureFlowType,
} from '../../../../../database/models/signature-request.model';
import {
  SignatureRequestSigner,
  SignerStatus,
} from '../../../../../database/models/signature-request-signer.model';
import Document from '../../../../../database/models/document.model';
import DocumentVersion from '../../../../../database/models/document-version.model';
import User from '../../../../../database/models/user.model';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import { Locale } from '@doc-era/i18n';
import Customer from '../../../../../database/models/customer.model';
import StorageFile from '../../../../../database/models/storage-file.model';
import { SignatureRequestCreatedPublisher } from '../events/signatureRequestCreated.publisher';
import { DecryptProtectedPdfUseCase } from './decrypt-protected-pdf.useCase';

type SignerInput = {
  userId?: string;
  customerId?: string;
  email: string;
  name: string;
  isExternal: boolean;
  order: number;
  label?: string;
  language?: Locale;
  signaturePosition?: {
    pageNumber: number;
    x: number;
    y: number;
    width?: number;
    height?: number;
  };
};

type Params = {
  organizationId: string;
  documentVersionId: string;
  flowType: SignatureFlowType;
  signers: SignerInput[];
  message?: string;
  pdfPassword?: string;
  expiresAt?: Date;
  requestedByUserId: string;
  batchId?: string;
};

type Response = {
  id: string;
  organizationId: string;
  documentId: string;
  documentVersionId: string;
  requestedByUserId: string;
  status: SignatureRequestStatus;
  flowType: SignatureFlowType;
  message: string | null;
  expiresAt: Date | null;
  signers: Array<{
    id: string;
    userId: string | null;
    email: string;
    name: string;
    isExternal: boolean;
    order: number;
    status: SignerStatus;
    accessToken: string | null;
  }>;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class CreateSignatureRequestUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(CreateSignatureRequestUseCase.name);

  constructor(
    @InjectModel(SignatureRequest)
    private readonly signatureRequestModel: typeof SignatureRequest,
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentVersion)
    private readonly versionModel: typeof DocumentVersion,
    @InjectModel(User)
    private readonly userModel: typeof User,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    private readonly sequelize: Sequelize,
    private readonly signatureRequestCreatedPublisher: SignatureRequestCreatedPublisher,
    private readonly decryptProtectedPdfUseCase: DecryptProtectedPdfUseCase,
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
      documentVersionId,
      flowType,
      signers,
      message,
      pdfPassword,
      expiresAt,
      requestedByUserId,
      batchId,
    } = params;

    // Validate that we have at least one signer
    if (!signers || signers.length === 0) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.signersRequired',
      );
    }

    // Validate document version exists
    const version = await this.versionModel.findOne({
      where: { id: documentVersionId },
      include: [
        {
          model: Document,
          as: 'document',
          where: { organizationId },
        },
        {
          model: StorageFile,
          as: 'storageFile',
        },
      ],
      transaction,
    });

    if (!version) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.versionNotFound',
      );
    }

    if (!version.storageFile) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.versionFileNotFound',
      );
    }

    const documentId = version.documentId;

    // Validate that requester is a member of the organization
    const requester = await this.memberModel.findOne({
      where: {
        organizationId,
        userId: requestedByUserId,
      },
      transaction,
    });

    if (!requester) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.userNotOrgMember',
      );
    }

    // Check if there's already an active signature request for this version
    const existingRequest = await this.signatureRequestModel.findOne({
      where: {
        documentVersionId,
        status: [
          SignatureRequestStatus.PENDING,
          SignatureRequestStatus.IN_PROGRESS,
        ],
      },
      transaction,
    });

    if (existingRequest) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.activeRequestExists',
      );
    }

    // Language of client signers defaults to their customer's own language
    const customerLanguages = new Map<string, Locale | null>();

    // Validate signers
    for (const signer of signers) {
      // If signer has userId, validate they are a member
      if (signer.userId) {
        const member = await this.memberModel.findOne({
          where: {
            organizationId,
            userId: signer.userId,
          },
          transaction,
        });

        if (!member) {
          throw new AppException(
            HttpStatus.BAD_REQUEST,
            'errors.signing.signerNotOrgMember',
            { email: signer.email },
          );
        }
      }

      // A client signs as an external signer; it must be an active client of
      // this organization (never trust the id from the body).
      if (signer.customerId) {
        if (signer.userId || !signer.isExternal) {
          throw new AppException(
            HttpStatus.BAD_REQUEST,
            'errors.signing.customerInvalid',
          );
        }
        const customer = await this.customerModel.findOne({
          where: {
            id: signer.customerId,
            organizationId,
            isActive: true,
          },
          attributes: ['id', 'language'],
          transaction,
        });
        if (!customer) {
          throw new AppException(
            HttpStatus.BAD_REQUEST,
            'errors.signing.customerInvalid',
          );
        }
        customerLanguages.set(customer.id, customer.language ?? null);
      }
    }

    // Validate sequential flow orders
    if (flowType === SignatureFlowType.SEQUENTIAL) {
      const orders = signers.map((s) => s.order);
      const uniqueOrders = new Set(orders);

      if (uniqueOrders.size !== orders.length) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.signing.orderUnique',
        );
      }

      // Check if orders are continuous (0, 1, 2, ...)
      const sortedOrders = [...orders].sort((a, b) => a - b);
      for (let i = 0; i < sortedOrders.length; i++) {
        if (sortedOrders[i] !== i) {
          throw new AppException(
            HttpStatus.BAD_REQUEST,
            'errors.signing.orderSequential',
          );
        }
      }
    }

    // Check if document is password-protected and handle accordingly
    const isPasswordProtected = version.isPasswordProtected;

    if (isPasswordProtected) {
      this.logger.debug(
        `Document version ${documentVersionId} is password-protected. Will attempt to decrypt...`,
      );

      // We'll create the signature request first to get its ID, then decrypt
      // This is necessary because the decryption use case needs the signature request ID
      // If no password provided, we'll try with empty password (for PDFs encrypted with empty password)
    }

    // Create signature request
    const signatureRequest = await this.signatureRequestModel.create(
      {
        organizationId,
        documentId,
        documentVersionId,
        requestedByUserId,
        batchId: batchId || null,
        status: SignatureRequestStatus.PENDING,
        flowType,
        message: message || null,
        pdfPassword: pdfPassword || null,
        expiresAt: expiresAt || null,
        completedAt: null,
        cancelledAt: null,
        cancelledByUserId: null,
        cancellationReason: null,
      },
      { transaction },
    );

    // Decrypt PDF if password-protected
    if (isPasswordProtected) {
      try {
        // Use provided password or empty string (for PDFs encrypted with empty password)
        const passwordToUse = pdfPassword || '';

        await this.decryptProtectedPdfUseCase.execute(
          {
            signatureRequestId: signatureRequest.id,
            originalVersionId: documentVersionId,
            storageFileId: version.storageFile.id,
            password: passwordToUse,
            organizationId,
          },
          transaction,
        );

        this.logger.debug(
          `Successfully decrypted PDF for signature request ${signatureRequest.id}`,
        );
      } catch (error) {
        this.logger.error(
          `Failed to decrypt PDF for signature request ${signatureRequest.id}: ${error.message}`,
        );

        // If decryption failed, provide helpful error message
        const errorMessage = error.message?.toLowerCase() || '';
        if (
          errorMessage.includes('senha incorreta') ||
          errorMessage.includes('password')
        ) {
          throw new AppException(
            HttpStatus.BAD_REQUEST,
            'errors.signing.pdfPasswordRequired',
          );
        }

        // The error will bubble up and the transaction will be rolled back
        throw error;
      }
    }

    // Create signers
    const createdSigners = await Promise.all(
      signers.map(async (signer) => {
        // Generate access token for all signers (will be used in email links)
        const accessToken = crypto.randomBytes(32).toString('hex');
        const tokenExpiresAt = new Date();
        tokenExpiresAt.setDate(tokenExpiresAt.getDate() + 30); // Token valid for 30 days

        return this.signerModel.create(
          {
            signatureRequestId: signatureRequest.id,
            userId: signer.userId || null,
            customerId: signer.customerId || null,
            email: signer.email,
            name: signer.name,
            isExternal: signer.isExternal,
            order: signer.order,
            label: signer.label || null,
            language:
              signer.language ??
              (signer.customerId
                ? customerLanguages.get(signer.customerId)
                : null) ??
              null,
            status: SignerStatus.PENDING,
            accessToken,
            tokenExpiresAt,
            signedAt: null,
            declinedAt: null,
            declineReason: null,
            notifiedAt: null,
            signaturePageNumber: signer.signaturePosition?.pageNumber || null,
            signaturePositionX: signer.signaturePosition?.x || null,
            signaturePositionY: signer.signaturePosition?.y || null,
            signatureWidth: signer.signaturePosition?.width || null,
            signatureHeight: signer.signaturePosition?.height || null,
          },
          { transaction },
        );
      }),
    );

    this.logger.debug(
      `Signature request ${signatureRequest.id} created for document version ${documentVersionId}`,
    );

    // Publish event to notify signers
    await this.signatureRequestCreatedPublisher.execute(
      {
        signatureRequestId: signatureRequest.id,
        organizationId,
        documentId,
        documentVersionId,
        flowType,
        signers: createdSigners.map((s) => ({
          id: s.id,
          email: s.email,
          name: s.name,
          isExternal: s.isExternal,
          order: s.order,
          accessToken: s.accessToken!,
        })),
      },
      transaction,
    );

    return {
      id: signatureRequest.id,
      organizationId: signatureRequest.organizationId,
      documentId: signatureRequest.documentId,
      documentVersionId: signatureRequest.documentVersionId,
      requestedByUserId: signatureRequest.requestedByUserId,
      status: signatureRequest.status,
      flowType: signatureRequest.flowType,
      message: signatureRequest.message,
      expiresAt: signatureRequest.expiresAt,
      signers: createdSigners.map((s) => ({
        id: s.id,
        userId: s.userId,
        email: s.email,
        name: s.name,
        isExternal: s.isExternal,
        order: s.order,
        status: s.status,
        accessToken: s.accessToken,
      })),
      createdAt: signatureRequest.createdAt,
      updatedAt: signatureRequest.updatedAt,
    };
  }
}
