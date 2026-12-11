import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { reachableSignatureRequest } from '../../../../../shared/utils/purged-documents';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import {
  SignatureRequest,
  SignatureRequestStatus,
} from '../../../../../database/models/signature-request.model';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import { Signature } from '../../../../../database/models/signature.model';
import Document from '../../../../../database/models/document.model';
import DocumentVersion from '../../../../../database/models/document-version.model';
import User from '../../../../../database/models/user.model';
import StorageFile from '../../../../../database/models/storage-file.model';

type Params = {
  signatureRequestId: string;
  organizationId: string;
};

type Response = {
  id: string;
  organizationId: string;
  documentId: string;
  documentVersionId: string;
  document: {
    id: string;
    name: string;
    description: string | null;
  };
  version: {
    id: string;
    versionNumber: number;
    storageFile: {
      id: string;
      originalFilename: string;
      mimeType: string;
      size: number;
    };
  };
  requestedBy: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
  };
  status: SignatureRequestStatus;
  flowType: string;
  message: string | null;
  expiresAt: Date | null;
  completedAt: Date | null;
  signers: Array<{
    id: string;
    userId: string | null;
    email: string;
    name: string;
    isExternal: boolean;
    order: number;
    status: string;
    signedAt: Date | null;
    declinedAt: Date | null;
    declineReason: string | null;
    signature: {
      id: string;
      authenticationMethod: string;
      createdAt: Date;
    } | null;
  }>;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class GetSignatureRequestUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(GetSignatureRequestUseCase.name);

  constructor(
    @InjectModel(SignatureRequest)
    private readonly signatureRequestModel: typeof SignatureRequest,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { signatureRequestId, organizationId } = params;

    const request = await this.signatureRequestModel.findOne({
      where: {
        id: signatureRequestId,
        organizationId,
        // Purged documents/versions (kept as signing evidence) are gone for the org.
        ...reachableSignatureRequest(),
      },
      include: [
        {
          model: Document,
          as: 'document',
          attributes: ['id', 'name', 'description'],
        },
        {
          model: DocumentVersion,
          as: 'documentVersion',
          attributes: ['id', 'versionNumber'],
          include: [
            {
              model: StorageFile,
              as: 'storageFile',
              attributes: ['id', 'originalFilename', 'mimeType', 'size'],
            },
          ],
        },
        {
          model: User,
          as: 'requestedBy',
          attributes: ['id', 'email', 'firstName', 'lastName'],
        },
        {
          model: SignatureRequestSigner,
          as: 'signers',
          include: [
            {
              model: Signature,
              as: 'signature',
              attributes: ['id', 'authenticationMethod', 'createdAt'],
              required: false,
            },
          ],
        },
      ],
      transaction,
    });

    if (!request) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.requestNotFound',
      );
    }

    return {
      id: request.id,
      organizationId: request.organizationId,
      documentId: request.documentId,
      documentVersionId: request.documentVersionId,
      document: {
        id: request.document!.id,
        name: request.document!.name,
        description: request.document!.description,
      },
      version: {
        id: request.documentVersion!.id,
        versionNumber: request.documentVersion!.versionNumber,
        storageFile: {
          id: request.documentVersion!.storageFile!.id,
          originalFilename:
            request.documentVersion!.storageFile!.originalFilename,
          mimeType: request.documentVersion!.storageFile!.mimeType,
          size: request.documentVersion!.storageFile!.size,
        },
      },
      requestedBy: {
        id: request.requestedBy!.id,
        email: request.requestedBy!.email,
        firstName: request.requestedBy!.firstName,
        lastName: request.requestedBy!.lastName,
      },
      status: request.status,
      flowType: request.flowType,
      message: request.message,
      expiresAt: request.expiresAt,
      completedAt: request.completedAt,
      signers: request.signers!.map((signer) => ({
        id: signer.id,
        userId: signer.userId,
        email: signer.email,
        name: signer.name,
        isExternal: signer.isExternal,
        order: signer.order,
        status: signer.status,
        signedAt: signer.signedAt,
        declinedAt: signer.declinedAt,
        declineReason: signer.declineReason,
        signature: signer.signature
          ? {
              id: signer.signature.id,
              authenticationMethod: signer.signature.authenticationMethod,
              createdAt: signer.signature.createdAt,
            }
          : null,
      })),
      createdAt: request.createdAt,
      updatedAt: request.updatedAt,
    };
  }
}
