import {
  Injectable,
  BadRequestException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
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
import { SignatureRequestCreatedPublisher } from '../events/signatureRequestCreated.publisher';

type SignerInput = {
  userId?: string;
  email: string;
  name: string;
  isExternal: boolean;
  order: number;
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
  expiresAt?: Date;
  requestedByUserId: string;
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
    private readonly sequelize: Sequelize,
    private readonly signatureRequestCreatedPublisher: SignatureRequestCreatedPublisher,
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
      expiresAt,
      requestedByUserId,
    } = params;

    // Validate that we have at least one signer
    if (!signers || signers.length === 0) {
      throw new BadRequestException('Pelo menos um signatário é necessário');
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
      ],
      transaction,
    });

    if (!version) {
      throw new NotFoundException('Versão do documento não encontrada');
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
      throw new BadRequestException('Usuário não é membro desta organização');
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
      throw new BadRequestException(
        'Já existe uma solicitação de assinatura ativa para esta versão do documento',
      );
    }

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
          throw new BadRequestException(
            `Usuário ${signer.email} não é membro desta organização`,
          );
        }
      }
    }

    // Validate sequential flow orders
    if (flowType === SignatureFlowType.SEQUENTIAL) {
      const orders = signers.map((s) => s.order);
      const uniqueOrders = new Set(orders);

      if (uniqueOrders.size !== orders.length) {
        throw new BadRequestException(
          'Ordens de assinatura devem ser únicas para fluxo sequencial',
        );
      }

      // Check if orders are continuous (0, 1, 2, ...)
      const sortedOrders = [...orders].sort((a, b) => a - b);
      for (let i = 0; i < sortedOrders.length; i++) {
        if (sortedOrders[i] !== i) {
          throw new BadRequestException(
            'Ordens de assinatura devem ser sequenciais começando de 0',
          );
        }
      }
    }

    // Create signature request
    const signatureRequest = await this.signatureRequestModel.create(
      {
        organizationId,
        documentId,
        documentVersionId,
        requestedByUserId,
        status: SignatureRequestStatus.PENDING,
        flowType,
        message: message || null,
        expiresAt: expiresAt || null,
        completedAt: null,
        cancelledAt: null,
        cancelledByUserId: null,
        cancellationReason: null,
      },
      { transaction },
    );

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
            email: signer.email,
            name: signer.name,
            isExternal: signer.isExternal,
            order: signer.order,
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

    this.logger.log(
      `Signature request ${signatureRequest.id} created for document version ${documentVersionId}`,
    );

    // Publish event to notify signers
    transaction.afterCommit(async () => {
      await this.signatureRequestCreatedPublisher.execute({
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
      });
    });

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
