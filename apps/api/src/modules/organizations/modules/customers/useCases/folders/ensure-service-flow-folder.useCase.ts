import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../../database/models/customer.model';
import CustomerServiceFlow from '../../../../../../database/models/customer-service-flow.model';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import { UniqueFolderCreatorService } from '../../services/unique-folder-creator.service';
import ServiceFlow from '../../../../../../database/models/service-flow.model';
import { ApplyFolderTemplateUseCase } from './apply-folder-template.useCase';
import { EnsureCustomerFolderUseCase } from './ensure-customer-folder.useCase';

type Params = {
  organizationId: string;
  customerServiceFlowId: string;
  /** Acting user; becomes the folder's `createdByUserId`. */
  userId: string;
};

/** The service's folder id, or null when client folders are off. */
type Response = string | null;

/**
 * Makes sure a client's service has its folder inside the client's folder
 * (ensuring the client folder first). Same rules as the client folder: a
 * trashed folder counts as present. While the client folder is in the trash,
 * no service folder is created (returns null).
 */
@Injectable()
export class EnsureServiceFlowFolderUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    @InjectModel(CustomerServiceFlow)
    private readonly customerServiceFlowModel: typeof CustomerServiceFlow,
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    private readonly sequelize: Sequelize,
    private readonly ensureCustomerFolderUseCase: EnsureCustomerFolderUseCase,
    private readonly uniqueFolderCreator: UniqueFolderCreatorService,
    private readonly applyFolderTemplateUseCase: ApplyFolderTemplateUseCase,
    @InjectModel(ServiceFlow)
    private readonly serviceFlowModel: typeof ServiceFlow,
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

    const { organizationId, customerServiceFlowId, userId } = params;

    // Read without a lock first: the customer row is locked before the
    // service row (same order as the backfill), which avoids deadlocks.
    const found = await this.customerServiceFlowModel.findOne({
      where: { id: customerServiceFlowId },
      attributes: ['id', 'customerId'],
      include: [
        {
          model: Customer,
          attributes: [],
          where: { organizationId },
          required: true,
        },
      ],
      transaction,
    });
    if (!found) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.customers.serviceFlows.customerServiceNotFound',
      );
    }

    const clientFolderId = await this.ensureCustomerFolderUseCase.execute(
      {
        organizationId,
        customerId: found.customerId,
        creator: { userId },
      },
      transaction,
    );
    if (!clientFolderId) return null;

    const flow = await this.customerServiceFlowModel.findOne({
      where: { id: customerServiceFlowId },
      lock: transaction.LOCK.UPDATE,
      transaction,
    });
    if (!flow) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.customers.serviceFlows.customerServiceNotFound',
      );
    }

    if (flow.folderId) {
      const existing = await this.folderModel.scope('withDeleted').findOne({
        where: { id: flow.folderId, organizationId },
        attributes: ['id'],
        transaction,
      });
      if (existing) return existing.id;
    }

    // The client folder is in the trash: nowhere live to create the folder
    const clientFolder = await this.folderModel.findOne({
      where: { id: clientFolderId, organizationId },
      attributes: ['id'],
      transaction,
    });
    if (!clientFolder) return null;

    const folderId = await this.uniqueFolderCreator.create(
      {
        organizationId,
        parentFolderId: clientFolder.id,
        baseName: flow.name,
        creator: { userId },
      },
      transaction,
    );

    await flow.update({ folderId }, { transaction });

    // Only for a folder created now (see EnsureCustomerFolderUseCase)
    const serviceFlow = await this.serviceFlowModel.findOne({
      where: { id: flow.serviceFlowId, organizationId },
      attributes: ['id', 'folderTemplate'],
      transaction,
    });
    await this.applyFolderTemplateUseCase.execute(
      {
        organizationId,
        parentFolderId: folderId,
        names: serviceFlow?.folderTemplate ?? [],
        creator: { userId },
      },
      transaction,
    );
    return folderId;
  }
}
