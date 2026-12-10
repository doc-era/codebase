import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import CustomerSettings from '../../../../../../database/models/customer-settings.model';
import DocumentFolder from '../../../../../../database/models/document-folder.model';

type Params = {
  organizationId: string;
};

export type CustomerSettingsResponse = {
  clientFoldersEnabled: boolean;
  clientFoldersParentFolder: { id: string; name: string } | null;
  portalEnabled: boolean;
  clientFolderTemplate: string[];
};

@Injectable()
export class GetCustomerSettingsUseCase
  implements IUseCase<Params, CustomerSettingsResponse>
{
  constructor(
    @InjectModel(CustomerSettings)
    private readonly settingsModel: typeof CustomerSettings,
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<CustomerSettingsResponse> {
    const { organizationId } = params;

    const settings = await this.settingsModel.findByPk(organizationId, {
      transaction,
    });
    if (!settings) {
      return {
        clientFoldersEnabled: false,
        clientFoldersParentFolder: null,
        portalEnabled: false,
        clientFolderTemplate: [],
      };
    }

    // The default scope hides trashed folders, so a trashed parent reads as none.
    const parent = settings.clientFoldersParentFolderId
      ? await this.folderModel.findOne({
          where: {
            id: settings.clientFoldersParentFolderId,
            organizationId,
          },
          attributes: ['id', 'name'],
          transaction,
        })
      : null;

    return {
      clientFoldersEnabled: settings.clientFoldersEnabled,
      clientFoldersParentFolder: parent
        ? { id: parent.id, name: parent.name }
        : null,
      portalEnabled: settings.portalEnabled,
      clientFolderTemplate: settings.clientFolderTemplate ?? [],
    };
  }
}
