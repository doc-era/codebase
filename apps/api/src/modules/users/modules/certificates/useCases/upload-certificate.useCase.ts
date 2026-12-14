import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { UserCertificate } from '../../../../../database/models/user-certificate.model';
import { EncryptTextUseCase } from '../../../../../shared/useCases/encryptText.useCase';
import { CertificateValidationService } from '../services/certificate-validation.service';
import { UploadCertificateDto } from '../dto/upload-certificate.dto';
import { CertificateResponseDto } from '../dto/certificate-response.dto';

type Params = {
  userId: string;
  dto: UploadCertificateDto;
};

type Response = CertificateResponseDto;

@Injectable()
export class UploadCertificateUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(UploadCertificateUseCase.name);

  constructor(
    @InjectModel(UserCertificate)
    private readonly userCertificateModel: typeof UserCertificate,
    private readonly encryptTextUseCase: EncryptTextUseCase,
    private readonly certificateValidationService: CertificateValidationService,
  ) {}

  public async execute({ userId, dto }: Params): Promise<Response> {
    const { certificateFile, password, name } = dto;

    const validationResult =
      this.certificateValidationService.validateCertificate(
        certificateFile,
        password,
      );

    if (!validationResult.isValid || !validationResult.certificateInfo) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        validationResult.errorCode ?? 'errors.certificates.invalid',
        validationResult.errorParams,
      );
    }

    const certInfo = validationResult.certificateInfo;

    // Create hash of original certificate buffer for verification
    const originalBuffer = Buffer.from(certificateFile, 'base64');
    const crypto = require('crypto');
    const originalHash = crypto
      .createHash('sha256')
      .update(originalBuffer)
      .digest('hex');
    this.logger.debug(`📦 Original certificate hash: ${originalHash}`);
    this.logger.debug(
      `📦 Original certificate buffer size: ${originalBuffer.length} bytes`,
    );

    const encryptedCertificateData =
      await this.encryptTextUseCase.execute(certificateFile);
    const encryptedPassword = await this.encryptTextUseCase.execute(password);

    const certificate = await this.userCertificateModel.create({
      userId,
      certificateData: encryptedCertificateData,
      certificatePassword: encryptedPassword,
      certificateName: name,
      certificateType: certInfo.certificateType,
      subjectName: certInfo.subjectName,
      issuerName: certInfo.issuerName,
      validFrom: certInfo.validFrom,
      validUntil: certInfo.validUntil,
      isValid: !certInfo.isExpired,
      serialNumber: certInfo.serialNumber,
      metadata: certInfo.metadata,
    });

    return {
      id: certificate.id,
      name: certificate.certificateName,
      certificateType: certificate.certificateType,
      subjectName: certificate.subjectName,
      issuerName: certificate.issuerName,
      validFrom: certificate.validFrom,
      validUntil: certificate.validUntil,
      isValid: certificate.isValid,
      serialNumber: certificate.serialNumber,
      metadata: certificate.metadata,
      createdAt: certificate.createdAt,
    };
  }
}
