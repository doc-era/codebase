import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import {
  SignatureRequestSigner,
  SignerStatus,
} from '../../../../../database/models/signature-request-signer.model';
import {
  SignatureFlowType,
  SignatureRequest,
  SignatureRequestStatus,
} from '../../../../../database/models/signature-request.model';
import {
  Signature,
  SignatureAuthMethod,
} from '../../../../../database/models/signature.model';
import SignatureImage from '../../../../../database/models/signature-image.model';
import { DocumentSignedPublisher } from '../events/documentSigned.publisher';
import { SignatureRequestCompletedPublisher } from '../events/signatureRequestCompleted.publisher';
import { canSignerSignNow } from './signing-order';
import { AppException } from '../../../../../shared/i18n/app.exception';

export type SignAsSignerParams = {
  /** Loaded and locked FOR UPDATE by the caller, with `signatureRequest`. */
  signer: SignatureRequestSigner;
  /** 11 digits, already validated by the caller's rule. */
  cpf: string;
  signatureImageId?: string | null;
  authenticationMethod: SignatureAuthMethod;
  /** Auth-specific evidence (accessCodeId…, or accountId…). */
  metadata: Record<string, unknown>;
  /** Must include `cpf`. */
  additionalValidation: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
};

type SignAsSignerResult = {
  signatureId: string;
  requestCompleted: boolean;
};

/**
 * Post-authentication signing core shared by every entrypoint where the
 * signer proved who they are outside the platform login (public token +
 * e-mail code today, the client portal next). The caller authenticates,
 * locks the signer row and owns the transaction; this enforces the signing
 * rules, records the evidence and moves the request forward.
 */
@Injectable()
export class SignatureCoreService {
  private readonly logger = new Logger(SignatureCoreService.name);

  constructor(
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
    @InjectModel(SignatureRequest)
    private readonly signatureRequestModel: typeof SignatureRequest,
    @InjectModel(Signature)
    private readonly signatureModel: typeof Signature,
    @InjectModel(SignatureImage)
    private readonly signatureImageModel: typeof SignatureImage,
    private readonly documentSignedPublisher: DocumentSignedPublisher,
    private readonly signatureRequestCompletedPublisher: SignatureRequestCompletedPublisher,
  ) {}

  public async signAsSigner(
    params: SignAsSignerParams,
    transaction: Transaction,
  ): Promise<SignAsSignerResult> {
    const {
      signer,
      signatureImageId,
      authenticationMethod,
      metadata,
      additionalValidation,
      ipAddress,
      userAgent,
    } = params;
    const signatureRequest = signer.signatureRequest;

    // Programming guards, not user errors: callers validate the CPF with
    // their own rule (and answer 400); the evidence must carry those 11 digits.
    if (!/^\d{11}$/.test(params.cpf)) {
      throw new Error('signAsSigner: cpf must be 11 digits');
    }
    if (additionalValidation.cpf !== params.cpf) {
      throw new Error('signAsSigner: additionalValidation.cpf must be the cpf');
    }

    // Check if signer has biometric verification
    if (!signer.biometricVerificationId) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.biometric.required',
      );
    }

    // Check if already signed
    if (signer.status === SignerStatus.SIGNED) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.alreadySigned',
      );
    }

    // Check if declined
    if (signer.status === SignerStatus.DECLINED) {
      throw new AppException(HttpStatus.BAD_REQUEST, 'errors.signing.declined');
    }

    // Checked on the loaded request first (cheap refusal), and again under
    // the request lock below.
    this.assertRequestOpen(signatureRequest);

    // In a sequential flow, every previous signer must have signed
    if (signatureRequest.flowType === SignatureFlowType.SEQUENTIAL) {
      const requestSigners = await this.signerModel.findAll({
        where: { signatureRequestId: signatureRequest.id },
        attributes: ['id', 'order', 'status'],
        transaction,
      });
      if (!canSignerSignNow(requestSigners, signer)) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.signing.notYourTurn',
        );
      }
    }

    // Validate signatureImageId if provided: it must be an image this signer
    // created (create-external-signature-image records the owner)
    if (signatureImageId) {
      const signatureImage = await this.signatureImageModel.findByPk(
        signatureImageId,
        { transaction },
      );

      if (!signatureImage || signatureImage.signerId !== signer.id) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.signing.signatureImageNotFound',
        );
      }
    }

    // Create signature record
    const signature = await this.signatureModel.create(
      {
        signatureRequestId: signatureRequest.id,
        signerId: signer.id,
        userId: signer.userId,
        authenticationMethod,
        certificateId: null,
        ipAddress,
        userAgent,
        geolocation: null, // Could be added later with geolocation API
        metadata,
        additionalValidation,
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
      `Signature created for signer ${signer.id} on request ${signatureRequest.id}`,
    );

    // Lock the signature request row before recounting. Without it, two
    // signers finishing at the same time each see the other as still pending
    // and the request never leaves IN_PROGRESS. With the lock, the second
    // transaction waits for the first to commit and then (READ COMMITTED)
    // sees both signatures.
    // NO KEY UPDATE rather than UPDATE: the signature insert above already
    // holds a KEY SHARE lock on this row (FK), and FOR UPDATE conflicts with
    // KEY SHARE, so two concurrent signers could deadlock. NO KEY UPDATE only
    // conflicts with itself (and stronger locks), which is what we need.
    const lockedRequest = await this.signatureRequestModel.findByPk(
      signatureRequest.id,
      { lock: transaction.LOCK.NO_KEY_UPDATE, transaction },
    );

    // The request was read before this lock: a cancel (or completion /
    // expiry) committed since then must still refuse. Throwing rolls back the
    // signature created above.
    if (!lockedRequest) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.requestNotFound',
      );
    }
    this.assertRequestOpen(lockedRequest);

    // Check if all signers have signed
    const allSigners = await this.signerModel.findAll({
      where: {
        signatureRequestId: signatureRequest.id,
      },
      transaction,
    });

    const allSigned = allSigners.every((s) => s.status === SignerStatus.SIGNED);

    if (allSigned) {
      // Update signature request status
      await this.signatureRequestModel.update(
        {
          status: SignatureRequestStatus.COMPLETED,
          completedAt: new Date(),
        },
        {
          where: {
            id: signatureRequest.id,
          },
          transaction,
        },
      );
    } else if (lockedRequest.status === SignatureRequestStatus.PENDING) {
      // Update to in_progress if not all signed yet
      await this.signatureRequestModel.update(
        {
          status: SignatureRequestStatus.IN_PROGRESS,
        },
        {
          where: {
            id: signatureRequest.id,
          },
          transaction,
        },
      );
    }

    // Published through the outbox: delivered only if the transaction commits.
    // In a sequential flow the consumer invites the next signer.
    await this.documentSignedPublisher.execute(
      {
        signatureRequestId: signatureRequest.id,
        signerId: signer.id,
        signatureId: signature.id,
        email: signer.email,
      },
      transaction,
    );

    if (allSigned) {
      this.logger.debug(
        `All signers completed for request ${signatureRequest.id}. Publishing completion event.`,
      );

      await this.signatureRequestCompletedPublisher.execute(
        {
          signatureRequestId: signatureRequest.id,
          organizationId: signatureRequest.organizationId,
          documentId: signatureRequest.documentId,
          documentVersionId: signatureRequest.documentVersionId,
        },
        transaction,
      );
    }

    return { signatureId: signature.id, requestCompleted: allSigned };
  }

  /** Refuses a cancelled, completed or expired request. */
  private assertRequestOpen(signatureRequest: SignatureRequest): void {
    // Check if signature request is cancelled or already completed
    if (
      signatureRequest.cancelledAt ||
      signatureRequest.status === SignatureRequestStatus.CANCELLED
    ) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.requestCancelledForSigning',
      );
    }

    if (signatureRequest.status === SignatureRequestStatus.COMPLETED) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.requestCompleted',
      );
    }

    // Check if signature request is expired
    if (
      signatureRequest.status === SignatureRequestStatus.EXPIRED ||
      (signatureRequest.expiresAt && new Date() > signatureRequest.expiresAt)
    ) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.requestExpiredForSigning',
      );
    }
  }
}
