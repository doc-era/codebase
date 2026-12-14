import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../../database/models/customer.model';
import CustomerSettings from '../../../../../../database/models/customer-settings.model';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import { customerFolderBaseName } from '../../services/customer-folder-name';
import { UniqueFolderCreatorService } from '../../services/unique-folder-creator.service';
import { ApplyFolderTemplateUseCase } from './apply-folder-template.useCase';
import { FolderCreator } from '../../services/folder-creator';

type Params = {
  organizationId: string;
  customerId: string;
  /** Who a folder created here is attributed to (a member, or the client's portal account). */
  creator: FolderCreator;
};

/** The client's folder id, or null when client folders are off. */
type Response = string | null;

/**
 * Makes sure the client has its folder under the configured parent. A folder
 * that is in the trash still counts as present (restoring it just works); a
 * new one is only created when `folderId` is null or the folder was purged.
 */
@Injectable()
export class EnsureCustomerFolderUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(CustomerSettings)
    private readonly settingsModel: typeof CustomerSettings,
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    private readonly sequelize: Sequelize,
    private readonly uniqueFolderCreator: UniqueFolderCreatorService,
    private readonly applyFolderTemplateUseCase: ApplyFolderTemplateUseCase,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction((transaction) =>
        this.execute(params, transaction),
      );
    }

    const { organizationId, customerId, creator } = params;

    // Row lock: concurrent calls for the same client wait here
    const customer = await this.customerModel.findOne({
      where: { id: customerId, organizationId },
      lock: transaction.LOCK.UPDATE,
      transaction,
    });
    if (!customer) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.customers.notFound');
    }

    const settings = await this.settingsModel.findByPk(organizationId, {
      transaction,
    });
    if (
      !settings?.clientFoldersEnabled ||
      !settings.clientFoldersParentFolderId
    ) {
      return null;
    }

    if (customer.folderId) {
      const existing = await this.folderModel.scope('withDeleted').findOne({
        where: { id: customer.folderId, organizationId },
        attributes: ['id'],
        transaction,
      });
      if (existing) return existing.id;
    }

    // A missing or trashed parent is not skipped: the caller's create fails
    // instead of leaving the client without a folder. Default scope leaves
    // out trashed folders.
    const parent = await this.folderModel.findOne({
      where: { id: settings.clientFoldersParentFolderId, organizationId },
      attributes: ['id'],
      transaction,
    });
    if (!parent) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.customers.clientFolderMissing',
      );
    }

    const folderId = await this.uniqueFolderCreator.create(
      {
        organizationId,
        parentFolderId: settings.clientFoldersParentFolderId,
        baseName: customerFolderBaseName(customer),
        creator,
      },
      transaction,
    );

    await customer.update({ folderId }, { transaction });

    // Only for a folder created now: later edits to the template (or a
    // template folder the firm deleted) are not re-applied here.
    await this.applyFolderTemplateUseCase.execute(
      {
        organizationId,
        parentFolderId: folderId,
        names: settings.clientFolderTemplate ?? [],
        creator,
      },
      transaction,
    );
    return folderId;
  }
}
