import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import * as crypto from 'crypto';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import { SignatureRequest } from '../../../../../database/models/signature-request.model';
import { Document } from '../../../../../database/models/document.model';
import {
  SignatureAccessCode,
  AccessCodeType,
} from '../../../../../database/models/signature-access-code.model';
import { SigningAccessCodeEmailUseCase } from '../../../../email/emails/signingAccessCode.useCase';
import { Op } from 'sequelize';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import { defaultLocale, Locale } from '@doc-era/i18n';

const SIGNING_CODE_TTL_MS = 15 * 60 * 1000;

type Params = {
  token: string;
  email: string;
  ipAddress?: string;
  locale?: Locale;
};

type Response = {
  message: string;
  expiresIn: number; // seconds
};

@Injectable()
export class RequestSigningCodeUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(RequestSigningCodeUseCase.name);

  constructor(
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
    @InjectModel(SignatureAccessCode)
    private readonly accessCodeModel: typeof SignatureAccessCode,
    private readonly signingAccessCodeEmailUseCase: SigningAccessCodeEmailUseCase,
    private readonly i18n: I18nService,
  ) {}

  public async execute({
    token,
    email,
    ipAddress,
    locale = defaultLocale,
  }: Params): Promise<Response> {
    // Find signer by access token
    const signer = await this.signerModel.findOne({
      where: {
        accessToken: token,
      },
      include: [
        {
          model: SignatureRequest,
          as: 'signatureRequest',
          include: [
            {
              model: Document,
              as: 'document',
            },
          ],
        },
      ],
    });

    if (!signer) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.tokenNotFound',
      );
    }

    // Validate email matches
    if (signer.email.toLowerCase() !== email.toLowerCase()) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.emailMismatchSigner',
      );
    }

    // Check if already signed
    if (signer.status === 'signed') {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.alreadySigned',
      );
    }

    // Check if declined
    if (signer.status === 'declined') {
      throw new AppException(HttpStatus.BAD_REQUEST, 'errors.signing.declined');
    }

    // Check if token is expired
    if (signer.tokenExpiresAt && new Date() > signer.tokenExpiresAt) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.tokenExpired',
      );
    }

    // Check if signature request is expired
    if (
      signer.signatureRequest.expiresAt &&
      new Date() > signer.signatureRequest.expiresAt
    ) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.requestExpired',
      );
    }

    // Check if signature request is cancelled
    if (signer.signatureRequest.cancelledAt) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.requestCancelled',
      );
    }

    // Rate limiting: Check for recent code requests (last hour)
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const recentCodes = await this.accessCodeModel.count({
      where: {
        signerId: signer.id,
        codeType: AccessCodeType.SIGNING,
        createdAt: {
          [Op.gte]: oneHourAgo,
        },
      },
    });

    if (recentCodes >= 3) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.codeRequestLimit',
      );
    }

    // Invalidate previous unused codes
    await this.accessCodeModel.update(
      {
        usedAt: new Date(),
      },
      {
        where: {
          signerId: signer.id,
          codeType: AccessCodeType.SIGNING,
          usedAt: null,
        },
      },
    );

    // Generate 6-digit code
    const accessCode = crypto.randomInt(100000, 1000000).toString();

    // Calculate expiration (15 minutes)
    const expiresAt = new Date(Date.now() + SIGNING_CODE_TTL_MS);

    // Save access code
    await this.accessCodeModel.create({
      signerId: signer.id,
      accessCode,
      codeType: AccessCodeType.SIGNING,
      expiresAt,
      usedAt: null,
      sessionToken: null,
      sessionExpiresAt: null,
      sessionUsedAt: null,
      ipAddress,
    });

    // The email goes to the signer in their language; `locale` above is the
    // language of the request that asked for it
    const emailLocale = await this.i18n.localeForSigner(signer.id);

    // Send email with code
    await this.signingAccessCodeEmailUseCase.execute({
      to: signer.email,
      subject: this.i18n.t(
        emailLocale,
        'emails.signing.signingAccessCode.subject',
        { documentName: signer.signatureRequest.document.name },
      ),
      locale: emailLocale,
      data: {
        signerName: signer.name,
        documentName: signer.signatureRequest.document.name,
        accessCode,
        expiresInMinutes: SIGNING_CODE_TTL_MS / 60_000,
      },
    });

    this.logger.log(
      `Access code generated for signer ${signer.id} (${signer.email})`,
    );

    return {
      message: this.i18n.t(locale, 'common.signing.codeSent'),
      expiresIn: SIGNING_CODE_TTL_MS / 1000,
    };
  }
}
