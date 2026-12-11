import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { UserCertificate } from '../../../../../database/models/user-certificate.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = {
  userId: string;
  certificateId: string;
};

type Response = void;

@Injectable()
export class DeleteCertificateUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(DeleteCertificateUseCase.name);

  constructor(
    @InjectModel(UserCertificate)
    private readonly userCertificateModel: typeof UserCertificate,
  ) {}

  public async execute({ userId, certificateId }: Params): Promise<Response> {
    this.logger.log(`Deleting certificate ${certificateId} for user ${userId}`);

    const certificate = await this.userCertificateModel.findByPk(certificateId);

    if (!certificate) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.certificates.notFound',
      );
    }

    // Ensure certificate belongs to the user
    if (certificate.userId !== userId) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'errors.certificates.deleteDenied',
      );
    }

    await certificate.destroy();

    this.logger.debug(`Certificate ${certificateId} deleted successfully`);
  }
}
