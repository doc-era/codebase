import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { AppException } from '../../../shared/i18n/app.exception';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import SecurityAlert from '../../../database/models/security-alert.model';

type Params = {
  organizationId: string;
  alertId: string;
  resolvedByMemberId: string;
  resolutionNotes: string;
};

type Response = {
  success: boolean;
};

@Injectable()
export class ResolveSecurityAlertUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(SecurityAlert)
    private readonly securityAlertModel: typeof SecurityAlert,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, alertId, resolvedByMemberId, resolutionNotes } =
      params;

    const alert = await this.securityAlertModel.findOne({
      where: {
        id: alertId,
        organizationId,
      },
    });

    if (!alert) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.audit.alertNotFound',
      );
    }

    await alert.update({
      resolvedAt: new Date(),
      resolvedByMemberId,
      resolutionNotes,
    });

    return {
      success: true,
    };
  }
}
