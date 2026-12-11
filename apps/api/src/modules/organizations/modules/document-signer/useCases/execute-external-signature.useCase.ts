import { Injectable, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import {
  SignatureAccessCode,
  AccessCodeType,
} from '../../../../../database/models/signature-access-code.model';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import { SignatureRequest } from '../../../../../database/models/signature-request.model';
import { SignatureAuthMethod } from '../../../../../database/models/signature.model';
import { SignatureCoreService } from '../services/signature-core.service';
import { isValidCpf } from '../../../../../shared/utils/tax-id';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import { defaultLocale, Locale } from '@doc-era/i18n';

type Params = {
  token: string;
  sessionToken: string;
  cpf: string;
  signatureImageId?: string;
  ipAddress?: string;
  userAgent?: string;
  locale?: Locale;
};

type Response = {
  success: boolean;
  message: string;
  signatureId: string;
};

/**
 * Public signing (token + e-mail code). Authenticates the external signer
 * (access token, verified session, CPF format) and hands the signing itself
 * to SignatureCoreService, in the same transaction.
 */
@Injectable()
export class ExecuteExternalSignatureUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    @InjectModel(SignatureAccessCode)
    private readonly accessCodeModel: typeof SignatureAccessCode,
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
    private readonly signatureCoreService: SignatureCoreService,
    private readonly sequelize: Sequelize,
    private readonly i18n: I18nService,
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
    const {
      token,
      sessionToken,
      cpf,
      signatureImageId,
      ipAddress,
      userAgent,
      locale = defaultLocale,
    } = params;

    // Find the external signer by access token. Locked so two concurrent
    // requests for the same signer cannot both sign.
    const signer = await this.signerModel.findOne({
      where: {
        accessToken: token,
        isExternal: true,
      },
      include: [
        {
          model: SignatureRequest,
          as: 'signatureRequest',
        },
      ],
      lock: { level: transaction.LOCK.UPDATE, of: this.signerModel },
      transaction,
    });

    if (!signer) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.tokenNotFound',
      );
    }

    // Check if token is expired
    if (signer.tokenExpiresAt && new Date() > signer.tokenExpiresAt) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.tokenExpired',
      );
    }

    // Find access code with session token. Locked so the same session token
    // cannot be spent by two concurrent requests.
    const accessCodeRecord = await this.accessCodeModel.findOne({
      where: {
        signerId: signer.id,
        sessionToken,
        codeType: AccessCodeType.SIGNING,
      },
      lock: transaction.LOCK.UPDATE,
      transaction,
    });

    if (!accessCodeRecord) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.sessionInvalid',
      );
    }

    // Check if session token was already used
    if (accessCodeRecord.sessionUsedAt) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.sessionUsed',
      );
    }

    // Check if session token is expired
    if (
      accessCodeRecord.sessionExpiresAt &&
      new Date() > accessCodeRecord.sessionExpiresAt
    ) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.sessionExpired',
      );
    }

    // Validate CPF format (an external signer has no CPF on record)
    if (!isValidCpf(cpf)) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.invalidCpf',
      );
    }

    // Mark session token as used (rolled back if the core refuses)
    await accessCodeRecord.update(
      {
        sessionUsedAt: new Date(),
      },
      { transaction },
    );

    const { signatureId } = await this.signatureCoreService.signAsSigner(
      {
        signer,
        cpf,
        signatureImageId,
        authenticationMethod: SignatureAuthMethod.EXTERNAL_EMAIL_CODE,
        metadata: {
          accessCodeId: accessCodeRecord.id,
          verifiedAt: new Date().toISOString(),
        },
        additionalValidation: {
          cpf,
          codeType: 'email',
        },
        ipAddress,
        userAgent,
      },
      transaction,
    );

    return {
      success: true,
      message: this.i18n.t(locale, 'common.signing.documentSigned'),
      signatureId,
    };
  }
}
