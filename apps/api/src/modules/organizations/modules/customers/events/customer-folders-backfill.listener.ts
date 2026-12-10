import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { DoceraSubscribe } from '../../../../events/docera-subscribe.decorator';
import { CUSTOMER_EXCHANGE } from '../../../../events/exchanges';
import Customer from '../../../../../database/models/customer.model';
import CustomerServiceFlow from '../../../../../database/models/customer-service-flow.model';
import CustomerSettings from '../../../../../database/models/customer-settings.model';
import ServiceFlow from '../../../../../database/models/service-flow.model';
import DocumentFolder from '../../../../../database/models/document-folder.model';
import { ApplyFolderTemplateUseCase } from '../useCases/folders/apply-folder-template.useCase';
import { EnsureCustomerFolderUseCase } from '../useCases/folders/ensure-customer-folder.useCase';
import { EnsureServiceFlowFolderUseCase } from '../useCases/folders/ensure-service-flow-folder.useCase';
import { CustomerFoldersBackfillRequestedPublisherParams } from './customer-folders-backfill-requested.publisher';

type Response = void;

const BATCH_SIZE = 200;

/**
 * Listener for customer.folders.backfill_requested.
 *
 * Creates the client folder (and one folder per service) for every existing
 * client of the organization. Folders only: documents are never moved or
 * linked. With `applyTemplates`, also adds the missing template folders to
 * the client and serviço folders. Idempotent, so redelivery is harmless. A client that fails is
 * logged and skipped so it cannot block the rest.
 */
@Injectable()
export class CustomerFoldersBackfillListener
  implements IUseCase<CustomerFoldersBackfillRequestedPublisherParams, Response>
{
  private readonly logger = new Logger(CustomerFoldersBackfillListener.name);

  constructor(
    private readonly sequelize: Sequelize,
    private readonly ensureCustomerFolderUseCase: EnsureCustomerFolderUseCase,
    private readonly ensureServiceFlowFolderUseCase: EnsureServiceFlowFolderUseCase,
    private readonly applyFolderTemplateUseCase: ApplyFolderTemplateUseCase,
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(CustomerServiceFlow)
    private readonly customerServiceFlowModel: typeof CustomerServiceFlow,
    @InjectModel(CustomerSettings)
    private readonly settingsModel: typeof CustomerSettings,
  ) {}

  @DoceraSubscribe({
    exchange: CUSTOMER_EXCHANGE,
    routingKey: 'customer.folders.backfill_requested',
    queue: 'customer.folders.backfill_requested',
  })
  public async execute(
    params: CustomerFoldersBackfillRequestedPublisherParams,
  ): Promise<Response> {
    const {
      organizationId,
      requestedByUserId,
      applyTemplates = false,
    } = params;

    // Re-read: the option may have been turned off before delivery
    const settings = await this.settingsModel.findByPk(organizationId);
    if (
      !settings?.clientFoldersEnabled ||
      !settings.clientFoldersParentFolderId
    ) {
      this.logger.log(
        `Client folders are off for organization ${organizationId}; skipping backfill`,
      );
      return;
    }

    let lastId: string | null = null;
    let processed = 0;
    let failed = 0;

    // Keyset paging by id: stable even while folderId is being updated
    for (;;) {
      const customers: Customer[] = await this.customerModel.findAll({
        where: {
          organizationId,
          ...(lastId ? { id: { [Op.gt]: lastId } } : {}),
        },
        attributes: ['id'],
        order: [['id', 'ASC']],
        limit: BATCH_SIZE,
      });
      if (customers.length === 0) break;

      for (const customer of customers) {
        try {
          await this.backfillCustomer(
            organizationId,
            customer.id,
            requestedByUserId,
            applyTemplates ? (settings.clientFolderTemplate ?? []) : null,
          );
          processed++;
        } catch (error) {
          failed++;
          this.logger.error(
            `Failed to backfill folders for customer ${customer.id} in organization ${organizationId}`,
            error instanceof Error ? error.stack : String(error),
          );
        }
      }

      lastId = customers[customers.length - 1].id;
      if (customers.length < BATCH_SIZE) break;
    }

    this.logger.log(
      `Client folders backfill for organization ${organizationId}: ${processed} ok, ${failed} failed`,
    );
  }

  private async backfillCustomer(
    organizationId: string,
    customerId: string,
    userId: string,
    /** Client template to apply, or null when templates are not applied. */
    clientTemplate: string[] | null,
  ): Promise<void> {
    await this.sequelize.transaction(async (transaction) => {
      const clientFolderId = await this.ensureCustomerFolderUseCase.execute(
        { organizationId, customerId, creator: { userId } },
        transaction,
      );
      if (clientTemplate) {
        await this.applyTo(
          organizationId,
          clientFolderId,
          clientTemplate,
          userId,
          transaction,
        );
      }

      const flows = await this.customerServiceFlowModel.findAll({
        where: { customerId },
        attributes: ['id'],
        include: clientTemplate
          ? [{ model: ServiceFlow, attributes: ['id', 'folderTemplate'] }]
          : [],
        order: [['id', 'ASC']],
        transaction,
      });
      for (const flow of flows) {
        const serviceFolderId =
          await this.ensureServiceFlowFolderUseCase.execute(
            { organizationId, customerServiceFlowId: flow.id, userId },
            transaction,
          );
        if (clientTemplate) {
          await this.applyTo(
            organizationId,
            serviceFolderId,
            flow.serviceFlow?.folderTemplate ?? [],
            userId,
            transaction,
          );
        }
      }
    });
  }

  /** Adds the template's missing folders to a live folder (skips trashed ones). */
  private async applyTo(
    organizationId: string,
    folderId: string | null,
    names: string[],
    userId: string,
    transaction: Transaction,
  ): Promise<void> {
    if (!folderId || names.length === 0) return;
    // Default scope leaves out trashed folders
    const folder = await this.folderModel.findOne({
      where: { id: folderId, organizationId },
      attributes: ['id'],
      transaction,
    });
    if (!folder) return;
    await this.applyFolderTemplateUseCase.execute(
      {
        organizationId,
        parentFolderId: folder.id,
        names,
        creator: { userId },
      },
      transaction,
    );
  }
}
