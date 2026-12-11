import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import CustomerSettings from '../../../../../../database/models/customer-settings.model';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import { AuditService } from '../../../../../audit/audit.service';
import { AuditAction } from '../../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../../database/enums/audit-resource-type.enum';
import { UpdatePortalSettingsUseCase } from '../portal/update-portal-settings.useCase';
import { CustomerFoldersBackfillRequestedPublisher } from '../../events/customer-folders-backfill-requested.publisher';
import { normalizeFolderTemplate } from '../../services/folder-template';
import {
  CustomerSettingsResponse,
  GetCustomerSettingsUseCase,
} from './get-customer-settings.useCase';

type Params = {
  organizationId: string;
  userId: string;
  clientFoldersEnabled: boolean;
  // undefined keeps the stored parent (only allowed when disabling)
  clientFoldersParentFolderId?: string | null;
  // undefined keeps the stored value; turned off whenever client folders are
  portalEnabled?: boolean;
  // undefined keeps the stored list
  clientFolderTemplate?: string[];
};

@Injectable()
export class UpdateCustomerSettingsUseCase
  implements IUseCase<Params, CustomerSettingsResponse>
{
  constructor(
    @InjectModel(CustomerSettings)
    private readonly settingsModel: typeof CustomerSettings,
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    private readonly sequelize: Sequelize,
    private readonly auditService: AuditService,
    private readonly getCustomerSettingsUseCase: GetCustomerSettingsUseCase,
    private readonly updatePortalSettingsUseCase: UpdatePortalSettingsUseCase,
    private readonly backfillRequestedPublisher: CustomerFoldersBackfillRequestedPublisher,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<CustomerSettingsResponse> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const {
      organizationId,
      userId,
      clientFoldersEnabled,
      clientFoldersParentFolderId,
      portalEnabled,
    } = params;

    const clientFolderTemplate =
      params.clientFolderTemplate === undefined
        ? undefined
        : normalizeFolderTemplate(params.clientFolderTemplate);

    if (clientFoldersEnabled && !clientFoldersParentFolderId) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.selectParentFolder',
      );
    }

    // Lock the row so two concurrent enables publish only one backfill, and
    // so a concurrent trash of the parent (DeleteFolderUseCase share-locks
    // this row) is serialized with this update. Taken before the folder lock
    // so both use cases lock settings first.
    const existing = await this.settingsModel.findByPk(organizationId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (clientFoldersParentFolderId) {
      // Default scope excludes trashed folders; always scoped to the org.
      // Share lock: the parent can't be trashed until this commits.
      const parent = await this.folderModel.findOne({
        where: { id: clientFoldersParentFolderId, organizationId },
        attributes: ['id'],
        lock: transaction.LOCK.SHARE,
        transaction,
      });
      if (!parent) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.documents.folderNotFound',
        );
      }
    }
    const wasEnabled = existing?.clientFoldersEnabled ?? false;

    if (existing) {
      await existing.update(
        {
          clientFoldersEnabled,
          ...(clientFoldersParentFolderId !== undefined && {
            clientFoldersParentFolderId,
          }),
          ...(clientFolderTemplate !== undefined && { clientFolderTemplate }),
        },
        { transaction },
      );
    } else {
      await this.settingsModel.create(
        {
          organizationId,
          clientFoldersEnabled,
          clientFoldersParentFolderId: clientFoldersParentFolderId ?? null,
          ...(clientFolderTemplate !== undefined && { clientFolderTemplate }),
        },
        { transaction },
      );
    }

    await this.auditService.log(
      {
        organizationId,
        userId,
        action: AuditAction.EDIT,
        resourceType: AuditResourceType.CUSTOMER,
        resourceId: organizationId,
        metadata: {
          details: {
            clientFoldersEnabled,
            clientFoldersParentFolderId:
              clientFoldersParentFolderId === undefined
                ? (existing?.clientFoldersParentFolderId ?? null)
                : clientFoldersParentFolderId,
            clientFolderTemplate: {
              before: existing?.clientFolderTemplate ?? [],
              after:
                clientFolderTemplate ?? existing?.clientFolderTemplate ?? [],
            },
          },
        },
      },
      transaction,
    );

    // The portal can't outlive client folders; the row is already locked above.
    // Enabling it without folders is rejected by UpdatePortalSettingsUseCase.
    const nextPortalEnabled =
      portalEnabled === true || clientFoldersEnabled ? portalEnabled : false;
    if (nextPortalEnabled !== undefined) {
      await this.updatePortalSettingsUseCase.execute(
        { organizationId, userId, portalEnabled: nextPortalEnabled },
        transaction,
      );
    }

    if (clientFoldersEnabled && !wasEnabled) {
      await this.backfillRequestedPublisher.execute(
        { organizationId, requestedByUserId: userId },
        transaction,
      );
    }

    return this.getCustomerSettingsUseCase.execute(
      { organizationId },
      transaction,
    );
  }
}
