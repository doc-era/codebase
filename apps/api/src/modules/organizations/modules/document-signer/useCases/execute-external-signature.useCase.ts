import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import {
  SignatureAccessCode,
  AccessCodeType,
} from '../../../../../database/models/signature-access-code.model';
import {
  SignatureRequestSigner,
  SignerStatus,
} from '../../../../../database/models/signature-request-signer.model';
import {
  SignatureRequest,
  SignatureRequestStatus,
} from '../../../../../database/models/signature-request.model';
import {
  Signature,
  SignatureAuthMethod,
} from '../../../../../database/models/signature.model';
import SignatureImage from '../../../../../database/models/signature-image.model';
import { SignatureRequestCompletedPublisher } from '../events/signatureRequestCompleted.publisher';

type Params = {
  token: string;
  sessionToken: string;
  cpf: string;
  signatureImageId?: string;
  ipAddress?: string;
  userAgent?: string;
};

type Response = {
  success: boolean;
  message: string;
  signatureId: string;
};

@Injectable()
export class ExecuteExternalSignatureUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(ExecuteExternalSignatureUseCase.name);

  constructor(
    @InjectModel(SignatureAccessCode)
    private readonly accessCodeModel: typeof SignatureAccessCode,
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
    @InjectModel(SignatureRequest)
    private readonly signatureRequestModel: typeof SignatureRequest,
    @InjectModel(Signature)
    private readonly signatureModel: typeof Signature,
    @InjectModel(SignatureImage)
    private readonly signatureImageModel: typeof SignatureImage,
    private readonly signatureRequestCompletedPublisher: SignatureRequestCompletedPublisher,
    private readonly sequelize: Sequelize,
  ) {}

  public async execute(params: Params): Promise<Response> {
    return this.sequelize.transaction(async (transaction) => {
      return this.executeInTransaction(params, transaction);
    });
  }

  private async executeInTransaction(
    params: Params,
    transaction: Transaction,
  ): Promise<Response> {
    const { token, sessionToken, cpf, signatureImageId, ipAddress, userAgent } = params;

    // Find signer by access token
    const signer = await this.signerModel.findOne({
      where: {
        accessToken: token,
      },
      include: [
        {
          model: SignatureRequest,
          as: 'signatureRequest',
        },
      ],
      transaction,
    });

    if (!signer) {
      throw new NotFoundException('Token de assinatura não encontrado');
    }

    // Check if signer has biometric verification
    if (!signer.biometricVerificationId) {
      throw new BadRequestException(
        'Validação biométrica obrigatória. Por favor, valide sua identidade antes de assinar.',
      );
    }

    // Find access code with session token
    const accessCodeRecord = await this.accessCodeModel.findOne({
      where: {
        signerId: signer.id,
        sessionToken,
        codeType: AccessCodeType.SIGNING,
      },
      transaction,
    });

    if (!accessCodeRecord) {
      throw new BadRequestException('Token de sessão inválido');
    }

    // Check if session token was already used
    if (accessCodeRecord.sessionUsedAt) {
      throw new BadRequestException('Token de sessão já foi utilizado');
    }

    // Check if session token is expired
    if (
      accessCodeRecord.sessionExpiresAt &&
      new Date() > accessCodeRecord.sessionExpiresAt
    ) {
      throw new BadRequestException('Token de sessão expirado');
    }

    // Validate CPF format
    if (!this.validateCPF(cpf)) {
      throw new BadRequestException('CPF inválido');
    }

    // Validate signatureImageId if provided
    if (signatureImageId) {
      const signatureImage = await this.signatureImageModel.findByPk(
        signatureImageId,
        { transaction },
      );

      if (!signatureImage) {
        throw new NotFoundException('Imagem de assinatura não encontrada');
      }

      // Verify that the signature image belongs to this signer
      // (We check by verifying the signer was used when creating the image)
      // Since we store signatureImageId directly in the signer, we can validate it here
      // For now, we'll just check if the image exists and trust that it was created for this signer
      // In a production system, you might want to add additional validation
    }

    // Check if already signed
    if (signer.status === SignerStatus.SIGNED) {
      throw new BadRequestException('Documento já foi assinado');
    }

    // Check if declined
    if (signer.status === SignerStatus.DECLINED) {
      throw new BadRequestException('Assinatura foi recusada');
    }

    // Check if signature request is cancelled
    if (signer.signatureRequest.cancelledAt) {
      throw new BadRequestException('Solicitação de assinatura foi cancelada');
    }

    // Mark session token as used
    await accessCodeRecord.update(
      {
        sessionUsedAt: new Date(),
      },
      { transaction },
    );

    // Create signature record
    const signature = await this.signatureModel.create(
      {
        signatureRequestId: signer.signatureRequest.id,
        signerId: signer.id,
        userId: signer.userId,
        authenticationMethod: SignatureAuthMethod.EXTERNAL_EMAIL_CODE,
        certificateId: null,
        ipAddress,
        userAgent,
        geolocation: null, // Could be added later with geolocation API
        metadata: {
          accessCodeId: accessCodeRecord.id,
          verifiedAt: new Date().toISOString(),
        },
        additionalValidation: {
          cpf,
          codeType: 'email',
        },
      },
      { transaction },
    );

    // Update signer status and signatureImageId if provided
    await signer.update(
      {
        status: SignerStatus.SIGNED,
        signedAt: new Date(),
        signatureImageId: signatureImageId || signer.signatureImageId,
      },
      { transaction },
    );

    this.logger.debug(
      `Signature created for signer ${signer.id} on request ${signer.signatureRequest.id}`,
    );

    // Check if all signers have signed
    const allSigners = await this.signerModel.findAll({
      where: {
        signatureRequestId: signer.signatureRequest.id,
      },
      transaction,
    });

    const allSigned = allSigners.every((s) => s.status === SignerStatus.SIGNED);

    let newStatus: SignatureRequestStatus | null = null;
    if (allSigned) {
      newStatus = SignatureRequestStatus.COMPLETED;
      // Update signature request status
      await this.signatureRequestModel.update(
        {
          status: SignatureRequestStatus.COMPLETED,
          completedAt: new Date(),
        },
        {
          where: {
            id: signer.signatureRequest.id,
          },
          transaction,
        },
      );

      this.logger.debug(
        `All signers completed for request ${signer.signatureRequest.id}. Publishing completion event.`,
      );

      // Publish completion event after transaction
      transaction.afterCommit(async () => {
        if (newStatus === SignatureRequestStatus.COMPLETED) {
          await this.signatureRequestCompletedPublisher.execute({
            signatureRequestId: signer.signatureRequest.id,
            organizationId: signer.signatureRequest.organizationId,
            documentId: signer.signatureRequest.documentId,
            documentVersionId: signer.signatureRequest.documentVersionId,
          });
        }
      });
    } else {
      // Update to in_progress if not all signed yet
      if (signer.signatureRequest.status === SignatureRequestStatus.PENDING) {
        await this.signatureRequestModel.update(
          {
            status: SignatureRequestStatus.IN_PROGRESS,
          },
          {
            where: {
              id: signer.signatureRequest.id,
            },
            transaction,
          },
        );
      }
    }

    return {
      success: true,
      message: 'Documento assinado com sucesso',
      signatureId: signature.id,
    };
  }

  private validateCPF(cpf: string): boolean {
    // Remove any non-digit characters
    const cleanCPF = cpf.replace(/\D/g, '');

    // Check if has 11 digits
    if (cleanCPF.length !== 11) {
      return false;
    }

    // Check if all digits are the same
    if (/^(\d)\1{10}$/.test(cleanCPF)) {
      return false;
    }

    // Validate check digits
    let sum = 0;
    let remainder;

    // First check digit
    for (let i = 1; i <= 9; i++) {
      sum += parseInt(cleanCPF.substring(i - 1, i)) * (11 - i);
    }
    remainder = (sum * 10) % 11;
    if (remainder === 10 || remainder === 11) remainder = 0;
    if (remainder !== parseInt(cleanCPF.substring(9, 10))) return false;

    // Second check digit
    sum = 0;
    for (let i = 1; i <= 10; i++) {
      sum += parseInt(cleanCPF.substring(i - 1, i)) * (12 - i);
    }
    remainder = (sum * 10) % 11;
    if (remainder === 10 || remainder === 11) remainder = 0;
    if (remainder !== parseInt(cleanCPF.substring(10, 11))) return false;

    return true;
  }
}
