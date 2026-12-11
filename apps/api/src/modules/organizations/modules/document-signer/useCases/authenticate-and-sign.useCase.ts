import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import * as bcrypt from 'bcrypt';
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
import {
  Signature,
  SignatureAuthMethod,
} from '../../../../../database/models/signature.model';
import User from '../../../../../database/models/user.model';
import { DocumentSignedPublisher } from '../events/documentSigned.publisher';
import { SignatureRequestCompletedPublisher } from '../events/signatureRequestCompleted.publisher';
import { canSignerSignNow } from '../services/signing-order';
import { GetDecryptedCertificateUseCase } from '../../../../users/modules/certificates/useCases/get-decrypted-certificate.useCase';

type Params = {
  signatureRequestId: string;
  signerId: string;
  email: string;
  password: string;
  authenticationMethod?: SignatureAuthMethod;
  certificateId?: string;
  ipAddress?: string;
  userAgent?: string;
};

type Response = {
  signature: {
    id: string;
    signatureRequestId: string;
    signerId: string;
    authenticationMethod: SignatureAuthMethod;
    createdAt: Date;
  };
  signatureRequest: {
    id: string;
    status: SignatureRequestStatus;
    completedAt: Date | null;
  };
};

@Injectable()
export class AuthenticateAndSignUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(AuthenticateAndSignUseCase.name);

  constructor(
    @InjectModel(SignatureRequest)
    private readonly signatureRequestModel: typeof SignatureRequest,
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
    @InjectModel(Signature)
    private readonly signatureModel: typeof Signature,
    @InjectModel(User)
    private readonly userModel: typeof User,
    private readonly sequelize: Sequelize,
    private readonly documentSignedPublisher: DocumentSignedPublisher,
    private readonly signatureRequestCompletedPublisher: SignatureRequestCompletedPublisher,
    private readonly getDecryptedCertificateUseCase: GetDecryptedCertificateUseCase,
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
      signatureRequestId,
      signerId,
      email,
      password,
      authenticationMethod = SignatureAuthMethod.EMAIL_PASSWORD,
      certificateId,
      ipAddress,
      userAgent,
    } = params;

    // Find signature request
    const signatureRequest = await this.signatureRequestModel.findByPk(
      signatureRequestId,
      {
        include: [
          {
            model: SignatureRequestSigner,
            as: 'signers',
          },
        ],
        transaction,
      },
    );

    if (!signatureRequest) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.requestNotFound',
      );
    }

    // Validate signature request status
    if (signatureRequest.status === SignatureRequestStatus.COMPLETED) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.requestCompleted',
      );
    }

    if (signatureRequest.status === SignatureRequestStatus.CANCELLED) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.declineRequestCancelled',
      );
    }

    if (signatureRequest.status === SignatureRequestStatus.EXPIRED) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.requestExpiredShort',
      );
    }

    // Check expiration
    if (signatureRequest.expiresAt && signatureRequest.expiresAt < new Date()) {
      await this.signatureRequestModel.update(
        { status: SignatureRequestStatus.EXPIRED },
        { where: { id: signatureRequestId }, transaction },
      );
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.requestSigningExpired',
      );
    }

    // Find signer
    const signer = await this.signerModel.findOne({
      where: {
        id: signerId,
        signatureRequestId,
      },
      transaction,
    });

    if (!signer) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.declineSignerNotFound',
      );
    }

    // Validate email matches
    if (signer.email.toLowerCase() !== email.toLowerCase()) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.emailMismatchSigner',
      );
    }

    // Validate signer status
    if (signer.status === SignerStatus.SIGNED) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.declineAlreadySigned',
      );
    }

    if (signer.status === SignerStatus.DECLINED) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.youDeclined',
      );
    }

    // Check if it's the signer's turn (for sequential flow)
    if (signatureRequest.flowType === SignatureFlowType.SEQUENTIAL) {
      const canSign = canSignerSignNow(signatureRequest.signers!, signer);

      if (!canSign) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.signing.notYourTurnWait',
        );
      }
    }

    // Authenticate user
    let userId: string | null = null;
    let validatedCertificateId: string | null = null;

    if (signer.userId) {
      // For organization members, validate against user password
      const user = await this.userModel.findByPk(signer.userId, {
        transaction,
      });

      if (!user) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.signing.userNotFound',
        );
      }

      // ALWAYS validate password for security
      const isPasswordValid = await bcrypt.compare(password, user.password);

      if (!isPasswordValid) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.signing.invalidPassword',
        );
      }

      userId = user.id;

      // Check if user has CPF registered
      if (!user.cpf) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.signing.cpfRequiredProfile',
        );
      }

      // If using certificate authentication, validate certificate
      if (authenticationMethod === SignatureAuthMethod.CERTIFICATE) {
        if (!certificateId) {
          throw new AppException(
            HttpStatus.BAD_REQUEST,
            'errors.signing.certificateIdRequired',
          );
        }

        // Validate certificate belongs to user and is valid
        try {
          await this.getDecryptedCertificateUseCase.execute({
            userId: user.id,
            certificateId,
          });

          // If we reach here, certificate is valid and belongs to the user
          validatedCertificateId = certificateId;

          this.logger.debug(
            `User ${user.id} will sign with certificate ${certificateId}`,
          );
        } catch (error) {
          this.logger.error(
            `Certificate validation failed for user ${user.id}:`,
            error,
          );
          throw new AppException(
            HttpStatus.BAD_REQUEST,
            'errors.signing.certificateInvalid',
          );
        }
      }
    } else {
      // For external users, only email/password is supported
      if (authenticationMethod === SignatureAuthMethod.CERTIFICATE) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.signing.externalNoCertificate',
        );
      }

      // For external users, we would need a separate mechanism
      // For now, we'll validate against a simple password sent via email
      // In a real scenario, you might want to create a temporary password system
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.externalSigningNotImplemented',
      );
    }

    // Check if signature already exists
    const existingSignature = await this.signatureModel.findOne({
      where: { signerId },
      transaction,
    });

    if (existingSignature) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.signatureAlreadyCreated',
      );
    }

    // Create signature
    const signature = await this.signatureModel.create(
      {
        signatureRequestId,
        signerId,
        userId,
        authenticationMethod,
        certificateId: validatedCertificateId,
        ipAddress: ipAddress || null,
        userAgent: userAgent || null,
        geolocation: null,
        metadata: {
          signedAt: new Date().toISOString(),
          email,
          authenticationMethod,
          ...(validatedCertificateId && {
            certificateId: validatedCertificateId,
          }),
        },
      },
      { transaction },
    );

    // Update signer status
    await this.signerModel.update(
      {
        status: SignerStatus.SIGNED,
        signedAt: new Date(),
      },
      {
        where: { id: signerId },
        transaction,
      },
    );

    // Update signature request status
    let newStatus: SignatureRequestStatus = signatureRequest.status;
    let completedAt: Date | null = null;

    if (newStatus === SignatureRequestStatus.PENDING) {
      newStatus = SignatureRequestStatus.IN_PROGRESS;
    }

    // Check if all signers have signed
    const allSigners = signatureRequest.signers!;
    const signedSigners = allSigners.filter(
      (s) => s.status === SignerStatus.SIGNED || s.id === signerId,
    );

    if (signedSigners.length === allSigners.length) {
      newStatus = SignatureRequestStatus.COMPLETED;
      completedAt = new Date();
    }

    await this.signatureRequestModel.update(
      {
        status: newStatus,
        completedAt,
      },
      {
        where: { id: signatureRequestId },
        transaction,
      },
    );

    this.logger.debug(
      `Document signed by ${email} for signature request ${signatureRequestId}`,
    );

    // Publish events
    await this.documentSignedPublisher.execute(
      {
        signatureRequestId,
        signerId,
        signatureId: signature.id,
        email,
      },
      transaction,
    );

    if (newStatus === SignatureRequestStatus.COMPLETED) {
      await this.signatureRequestCompletedPublisher.execute(
        {
          signatureRequestId,
          organizationId: signatureRequest.organizationId,
          documentId: signatureRequest.documentId,
          documentVersionId: signatureRequest.documentVersionId,
        },
        transaction,
      );
    }

    return {
      signature: {
        id: signature.id,
        signatureRequestId: signature.signatureRequestId,
        signerId: signature.signerId,
        authenticationMethod: signature.authenticationMethod,
        createdAt: signature.createdAt,
      },
      signatureRequest: {
        id: signatureRequest.id,
        status: newStatus,
        completedAt,
      },
    };
  }
}
