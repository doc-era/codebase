import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, Transaction } from 'sequelize';
import * as crypto from 'crypto';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import { SignatureRequest } from '../../../../../database/models/signature-request.model';
import {
  SignatureAccessCode,
  AccessCodeType,
} from '../../../../../database/models/signature-access-code.model';
import { checkAccessCodeAttempt } from '../services/access-code-attempts';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import { defaultLocale, Locale } from '@doc-era/i18n';

type Params = {
  token: string;
  code: string;
  locale?: Locale;
};

type Response = {
  message: string;
  sessionToken: string;
};

/**
 * Use case to verify download access code
 * Generates a session token valid for 5 minutes to download the file
 */
@Injectable()
export class VerifyDownloadCodeUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(VerifyDownloadCodeUseCase.name);

  constructor(
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
    @InjectModel(SignatureAccessCode)
    private readonly accessCodeModel: typeof SignatureAccessCode,
    private readonly sequelize: Sequelize,
    private readonly i18n: I18nService,
  ) {}

  public async execute(
    { token, code, locale = defaultLocale }: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute({ token, code, locale }, transaction);
      });
    }

    this.logger.log(`Verifying download code for token: ${token}`);

    // Find signer and validate
    const signer = await this.signerModel.findOne({
      where: { accessToken: token, isExternal: true },
      include: [
        {
          model: SignatureRequest,
          as: 'signatureRequest',
          where: { status: 'completed' },
        },
      ],
      transaction,
    });

    if (!signer || signer.tokenExpiresAt < new Date()) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.downloadTokenInvalidOrExpired',
      );
    }

    // Find the signer's active download code (requesting a new code
    // invalidates the previous ones, so there is at most one)
    const accessCode = await this.accessCodeModel.findOne({
      where: {
        signerId: signer.id,
        codeType: AccessCodeType.DOWNLOAD,
        expiresAt: { [Op.gte]: new Date() },
        usedAt: null, // Only consider unused codes
      },
      order: [['createdAt', 'DESC']],
      transaction,
    });

    if (!accessCode) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.codeInvalidOrExpired',
      );
    }

    // Spends one of the limited attempts; throws on a wrong code. Runs
    // outside the transaction so the counter survives the rollback.
    await checkAccessCodeAttempt(this.accessCodeModel, accessCode, code);

    // Invalidate all previous unused download sessions for this signer
    // Mark them as used instead of deleting for audit purposes
    const [invalidatedSessionsCount] = await this.accessCodeModel.update(
      { usedAt: new Date() },
      {
        where: {
          signerId: signer.id,
          codeType: AccessCodeType.DOWNLOAD_SESSION,
          usedAt: null,
        },
        transaction,
      },
    );

    if (invalidatedSessionsCount > 0) {
      this.logger.debug(
        `Invalidated ${invalidatedSessionsCount} previous download session(s) for signer ${signer.id}`,
      );
    }

    // Generate a session token for subsequent download action
    const sessionToken = crypto.randomBytes(32).toString('hex');
    const sessionTokenExpiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    // Store session token in signature_access_codes table
    await this.accessCodeModel.create(
      {
        signerId: signer.id,
        accessCode: sessionToken,
        codeType: AccessCodeType.DOWNLOAD_SESSION,
        expiresAt: sessionTokenExpiresAt,
      },
      { transaction },
    );

    // Mark the download code as used for audit purposes
    await accessCode.update({ usedAt: new Date() }, { transaction });

    this.logger.debug(
      `Download code verified successfully for signer ${signer.id}`,
    );

    return {
      message: this.i18n.t(locale, 'common.signing.codeVerified'),
      sessionToken,
    };
  }
}
