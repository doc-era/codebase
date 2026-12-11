import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import CustomerSettings from '../../../../../../database/models/customer-settings.model';
import { AuditService } from '../../../../../audit/audit.service';
import { AuditAction } from '../../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../../database/enums/audit-resource-type.enum';

type Params = {
  organizationId: string;
  userId: string;
  portalEnabled: boolean;
};

/** Turns the client portal on/off; it needs client folders to be enabled. */
@Injectable()
export class UpdatePortalSettingsUseCase implements IUseCase<Params, void> {
  constructor(
    @InjectModel(CustomerSettings)
    private readonly settingsModel: typeof CustomerSettings,
    private readonly sequelize: Sequelize,
    private readonly auditService: AuditService,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<void> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const { organizationId, userId, portalEnabled } = params;

    const settings = await this.settingsModel.findByPk(organizationId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (portalEnabled && !settings?.clientFoldersEnabled) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.enableFoldersBeforePortal',
      );
    }
    if (!settings || settings.portalEnabled === portalEnabled) {
      return;
    }

    await settings.update({ portalEnabled }, { transaction });

    await this.auditService.log(
      {
        organizationId,
        userId,
        action: AuditAction.EDIT,
        resourceType: AuditResourceType.CUSTOMER,
        resourceId: organizationId,
        metadata: { details: { portalEnabled } },
      },
      transaction,
    );
  }
}
