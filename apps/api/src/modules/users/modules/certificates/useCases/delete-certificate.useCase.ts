import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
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
      throw new NotFoundException('Certificado não encontrado');
    }

    // Ensure certificate belongs to the user
    if (certificate.userId !== userId) {
      throw new ForbiddenException(
        'Você não tem permissão para deletar este certificado',
      );
    }

    await certificate.destroy();

    this.logger.debug(`Certificate ${certificateId} deleted successfully`);
  }
}
