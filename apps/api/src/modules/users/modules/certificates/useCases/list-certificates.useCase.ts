import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { UserCertificate } from '../../../../../database/models/user-certificate.model';
import { CertificateResponseDto } from '../dto/certificate-response.dto';

type Params = {
  userId: string;
};

type Response = CertificateResponseDto[];

@Injectable()
export class ListCertificatesUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(ListCertificatesUseCase.name);

  constructor(
    @InjectModel(UserCertificate)
    private readonly userCertificateModel: typeof UserCertificate,
  ) {}

  public async execute({ userId }: Params): Promise<Response> {
    this.logger.log(`Listing certificates for user ${userId}`);

    const certificates = await this.userCertificateModel.findAll({
      where: { userId },
      attributes: [
        'id',
        'certificateName',
        'certificateType',
        'subjectName',
        'issuerName',
        'validFrom',
        'validUntil',
        'isValid',
        'serialNumber',
        'metadata',
        'createdAt',
      ],
      order: [['createdAt', 'DESC']],
    });

    return certificates.map((cert) => ({
      id: cert.id,
      name: cert.certificateName,
      certificateType: cert.certificateType,
      subjectName: cert.subjectName,
      issuerName: cert.issuerName,
      validFrom: cert.validFrom,
      validUntil: cert.validUntil,
      isValid: cert.isValid,
      serialNumber: cert.serialNumber,
      metadata: cert.metadata,
      createdAt: cert.createdAt,
    }));
  }
}
