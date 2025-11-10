import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { UserCertificate } from '../../../../../database/models/user-certificate.model';
import { DecryptTextUseCase } from '../../../../../shared/useCases/decryptText.useCase';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = {
  userId: string;
  certificateId: string;
};

type Response = {
  certificateBuffer: Buffer;
  password: string;
};

/**
 * Internal use case to get decrypted certificate for signing operations
 * This should NOT be exposed via API endpoints
 */
@Injectable()
export class GetDecryptedCertificateUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(GetDecryptedCertificateUseCase.name);

  constructor(
    @InjectModel(UserCertificate)
    private readonly userCertificateModel: typeof UserCertificate,
    private readonly decryptTextUseCase: DecryptTextUseCase,
  ) {}

  public async execute({ userId, certificateId }: Params): Promise<Response> {
    const certificate = await this.userCertificateModel.findByPk(certificateId);

    if (!certificate) {
      throw new NotFoundException('Certificado não encontrado');
    }

    if (certificate.userId !== userId) {
      throw new ForbiddenException(
        'Você não tem permissão para acessar este certificado',
      );
    }

    if (!certificate.isValid) {
      throw new ForbiddenException('Este certificado está expirado');
    }

    const certificateBase64 = await this.decryptTextUseCase.execute(
      certificate.certificateData,
    );
    const password = await this.decryptTextUseCase.execute(
      certificate.certificatePassword,
    );

    this.logger.debug(
      `📦 Decrypted base64 length: ${certificateBase64.length}`,
    );

    const certificateBuffer = Buffer.from(certificateBase64, 'base64');

    const crypto = require('crypto');
    const decryptedHash = crypto
      .createHash('sha256')
      .update(certificateBuffer)
      .digest('hex');
    this.logger.debug(`📦 Decrypted certificate hash: ${decryptedHash}`);
    this.logger.debug(
      `📦 Decrypted certificate buffer size: ${certificateBuffer.length} bytes`,
    );

    return {
      certificateBuffer,
      password,
    };
  }
}
