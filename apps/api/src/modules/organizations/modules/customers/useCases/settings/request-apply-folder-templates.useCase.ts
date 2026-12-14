import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import CustomerSettings from '../../../../../../database/models/customer-settings.model';
import { CustomerFoldersBackfillRequestedPublisher } from '../../events/customer-folders-backfill-requested.publisher';

type Params = {
  organizationId: string;
  userId: string;
};

/**
 * Asks for the folder templates to be applied to the existing client and
 * serviço folders. Runs through the client folders backfill (which also
 * creates any folder still missing); the work happens in the listener.
 */
@Injectable()
export class RequestApplyFolderTemplatesUseCase
  implements IUseCase<Params, void>
{
  constructor(
    @InjectModel(CustomerSettings)
    private readonly settingsModel: typeof CustomerSettings,
    private readonly sequelize: Sequelize,
    private readonly backfillRequestedPublisher: CustomerFoldersBackfillRequestedPublisher,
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

    const { organizationId, userId } = params;

    const settings = await this.settingsModel.findByPk(organizationId, {
      transaction,
    });
    if (!settings?.clientFoldersEnabled) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.enableFoldersFirst',
      );
    }

    await this.backfillRequestedPublisher.execute(
      { organizationId, requestedByUserId: userId, applyTemplates: true },
      transaction,
    );
  }
}
