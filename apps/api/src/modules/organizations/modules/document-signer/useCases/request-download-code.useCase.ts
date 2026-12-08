import * as crypto from 'crypto';
import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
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

type Params = {
  token: string;
  email: string;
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
  ) {}

  public async execute(
    { token, email }: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute({ token, email }, transaction);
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
      throw new NotFoundException('Token de download inválido');
    }

    // Verify email matches
    if (signer.email.toLowerCase() !== email.toLowerCase()) {
      throw new BadRequestException('Email não corresponde ao assinante');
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
      throw new HttpException(
        'Muitas solicitações de código. Tente novamente em uma hora.',
        HttpStatus.TOO_MANY_REQUESTS,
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
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes validity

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

    transaction.afterCommit(async () => {
      await this.downloadAccessCodeEmailUseCase.execute({
        to: signer.email,
        subject: `Código de acesso para download - ${signer.signatureRequest.document.name}`,
        data: {
          signerName: signer.name,
          documentName: signer.signatureRequest.document.name,
          accessCode: code,
          expiresInMinutes: 10,
        },
      });
    });

    this.logger.debug(`Download code sent to ${signer.email}`);

    return { message: 'Código de acesso enviado para seu email.' };
  }
}
