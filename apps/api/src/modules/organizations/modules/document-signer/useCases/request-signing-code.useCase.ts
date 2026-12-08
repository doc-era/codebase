import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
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

const SIGNING_CODE_TTL_MS = 15 * 60 * 1000;

type Params = {
  token: string;
  email: string;
  ipAddress?: string;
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
  ) {}

  public async execute({ token, email, ipAddress }: Params): Promise<Response> {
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
      throw new NotFoundException('Token de assinatura não encontrado');
    }

    // Validate email matches
    if (signer.email.toLowerCase() !== email.toLowerCase()) {
      throw new BadRequestException('Email não corresponde ao signatário');
    }

    // Check if already signed
    if (signer.status === 'signed') {
      throw new BadRequestException('Documento já foi assinado');
    }

    // Check if declined
    if (signer.status === 'declined') {
      throw new BadRequestException('Assinatura foi recusada');
    }

    // Check if token is expired
    if (signer.tokenExpiresAt && new Date() > signer.tokenExpiresAt) {
      throw new BadRequestException('Token de assinatura expirado');
    }

    // Check if signature request is expired
    if (
      signer.signatureRequest.expiresAt &&
      new Date() > signer.signatureRequest.expiresAt
    ) {
      throw new BadRequestException('Solicitação de assinatura expirada');
    }

    // Check if signature request is cancelled
    if (signer.signatureRequest.cancelledAt) {
      throw new BadRequestException('Solicitação de assinatura cancelada');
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
      throw new BadRequestException(
        'Limite de solicitações de código excedido. Tente novamente mais tarde.',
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

    // Send email with code
    await this.signingAccessCodeEmailUseCase.execute({
      to: signer.email,
      subject: `Código de acesso para assinar ${signer.signatureRequest.document.name}`,
      data: {
        signerName: signer.name,
        documentName: signer.signatureRequest.document.name,
        accessCode,
        expiresIn: '15 minutos',
      },
    });

    this.logger.log(
      `Access code generated for signer ${signer.id} (${signer.email})`,
    );

    return {
      message: 'Código de acesso enviado para seu email',
      expiresIn: SIGNING_CODE_TTL_MS / 1000,
    };
  }
}
