import * as crypto from 'crypto';
import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import { SignatureRequest } from '../../../../../database/models/signature-request.model';
import {
  SignatureAccessCode,
  AccessCodeType,
} from '../../../../../database/models/signature-access-code.model';
import { Document } from '../../../../../database/models/document.model';
import { DownloadAccessCodeEmailUseCase } from '../../../../email/emails/downloadAccessCode.useCase';
import { Sequelize } from 'sequelize-typescript';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import { defaultLocale, Locale } from '@doc-era/i18n';

const DOWNLOAD_CODE_TTL_MINUTES = 10;

type Params = {
  token: string;
  email: string;
  locale?: Locale;
};

type Response = {
  message: string;
};

/**
 * Use case to request a download access code
 * Generates a 6-digit code valid for 10 minutes and sends it via email
 */
@Injectable()
export class RequestDownloadCodeUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(RequestDownloadCodeUseCase.name);

  constructor(
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
    @InjectModel(SignatureAccessCode)
    private readonly accessCodeModel: typeof SignatureAccessCode,
    private readonly downloadAccessCodeEmailUseCase: DownloadAccessCodeEmailUseCase,
    private readonly sequelize: Sequelize,
    private readonly i18n: I18nService,
  ) {}

  public async execute(
    { token, email, locale = defaultLocale }: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute({ token, email, locale }, transaction);
      });
    }

    this.logger.log(`Requesting download code for token: ${token}`);

    // Find signer and validate
    const signer = await this.signerModel.findOne({
      where: { accessToken: token, isExternal: true },
      include: [
        {
          model: SignatureRequest,
          as: 'signatureRequest',
          where: { status: 'completed' },
          include: [{ model: Document, as: 'document' }],
        },
      ],
      transaction,
    });

    if (!signer) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.downloadTokenInvalid',
      );
    }

    // Verify email matches
    if (signer.email.toLowerCase() !== email.toLowerCase()) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.emailMismatchForDownload',
      );
    }

    // Rate limiting: max 3 codes per hour per signer
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const recentCodes = await this.accessCodeModel.count({
      where: {
        signerId: signer.id,
        codeType: AccessCodeType.DOWNLOAD,
        createdAt: { [Op.gte]: oneHourAgo },
      },
      transaction,
    });

    if (recentCodes >= 3) {
      throw new AppException(
        HttpStatus.TOO_MANY_REQUESTS,
        'errors.signing.downloadCodeRateLimit',
      );
    }

    // Invalidate all previous unused download codes for this signer
    // Mark them as used instead of deleting for audit purposes
    const [invalidatedCount] = await this.accessCodeModel.update(
      { usedAt: new Date() },
      {
        where: {
          signerId: signer.id,
          codeType: AccessCodeType.DOWNLOAD,
          usedAt: null,
        },
        transaction,
      },
    );

    if (invalidatedCount > 0) {
      this.logger.debug(
        `Invalidated ${invalidatedCount} previous download code(s) for signer ${signer.id}`,
      );
    }

    // Generate 6-digit code
    const code = crypto.randomInt(100000, 1000000).toString();
    const expiresAt = new Date(
      Date.now() + DOWNLOAD_CODE_TTL_MINUTES * 60 * 1000,
    );

    // Save code to database
    await this.accessCodeModel.create(
      {
        signerId: signer.id,
        accessCode: code,
        codeType: AccessCodeType.DOWNLOAD,
        expiresAt,
      },
      { transaction },
    );

    // The email goes to the signer in their language; `locale` is the
    // language of the request that asked for it
    const emailLocale = await this.i18n.localeForSigner(signer.id, transaction);

    transaction.afterCommit(async () => {
      await this.downloadAccessCodeEmailUseCase.execute({
        to: signer.email,
        subject: this.i18n.t(
          emailLocale,
          'emails.signing.downloadAccessCode.subject',
          { documentName: signer.signatureRequest.document.name },
        ),
        locale: emailLocale,
        data: {
          signerName: signer.name,
          documentName: signer.signatureRequest.document.name,
          accessCode: code,
          expiresInMinutes: DOWNLOAD_CODE_TTL_MINUTES,
        },
      });
    });

    this.logger.debug(`Download code sent to ${signer.email}`);

    return { message: this.i18n.t(locale, 'common.signing.downloadCodeSent') };
  }
}
