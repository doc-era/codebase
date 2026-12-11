import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { I18nService } from '../../../../../../shared/i18n/i18n.service';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../../database/models/customer.model';
import CustomerAccount from '../../../../../../database/models/customer-account.model';
import CustomerDocument from '../../../../../../database/models/customer-document.model';
import CustomerSettings from '../../../../../../database/models/customer-settings.model';
import Document from '../../../../../../database/models/document.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import Organization from '../../../../../../database/models/organization.model';
import { AuditService } from '../../../../../audit/audit.service';
import { AuditAction } from '../../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../../database/enums/audit-resource-type.enum';
import { PortalDocumentSharedEmailUseCase } from '../../../../../email/emails/portalDocumentShared.useCase';
import { buildPortalUrl } from '../../../../../portal/portal-url';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';
import { CheckDocumentAccessUseCase } from '../../../documents/useCases/check-document-access.useCase';
import {
  assertPortalEnabled,
  findLatestVersionId,
  PortalSharedDocumentResponse,
} from './portal-document-sharing';

type Params = {
  organizationId: string;
  customerId: string;
  documentId: string;
  userId: string;
  notify?: boolean;
};

@Injectable()
export class ShareCustomerDocumentUseCase
  implements IUseCase<Params, PortalSharedDocumentResponse>
{
  private readonly logger = new Logger(ShareCustomerDocumentUseCase.name);

  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(CustomerDocument)
    private readonly customerDocumentModel: typeof CustomerDocument,
    @InjectModel(CustomerSettings)
    private readonly settingsModel: typeof CustomerSettings,
    @InjectModel(CustomerAccount)
    private readonly accountModel: typeof CustomerAccount,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentVersion)
    private readonly versionModel: typeof DocumentVersion,
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    private readonly sequelize: Sequelize,
    private readonly auditService: AuditService,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
    private readonly checkDocumentAccessUseCase: CheckDocumentAccessUseCase,
    private readonly portalDocumentSharedEmailUseCase: PortalDocumentSharedEmailUseCase,
    private readonly i18n: I18nService,
  ) {}

  /**
   * With a `transaction` (e.g. linking and sharing in one go) only the database
   * work happens; the email is sent just when this use case owns the
   * transaction, after it commits.
   */
  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<PortalSharedDocumentResponse> {
    if (transaction) {
      return (await this.share(params, transaction)).response;
    }

    const { response, email } = await this.sequelize.transaction((t) =>
      this.share(params, t),
    );

    // Committed: a mail failure must not turn the share into a 500.
    if (email) {
      try {
        const locale = await this.i18n.localeForCustomer(params.customerId);
        await this.portalDocumentSharedEmailUseCase.execute({
          to: email.to,
          subject: this.i18n.t(locale, 'emails.portal.documentShared.subject'),
          locale,
          data: {
            organizationName: email.organizationName,
            customerName: email.customerName,
            portalLink: buildPortalUrl(email.slug, '/documentos'),
          },
        });
      } catch (error) {
        this.logger.error(
          `Failed to send portal document email (customer ${params.customerId})`,
          error instanceof Error ? error.stack : '',
        );
      }
    }
    return response;
  }

  private async share(params: Params, transaction: Transaction) {
    const { organizationId, customerId, documentId, userId } = params;

    const memberId = await this.getCurrentMemberUseCase.execute(
      { userId, organizationId },
      transaction,
    );

    const customer = await this.customerModel.findOne({
      where: { id: customerId, organizationId },
      attributes: ['id', 'name'],
      transaction,
    });
    if (!customer) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.customers.notFound');
    }

    await assertPortalEnabled(this.settingsModel, organizationId, transaction);

    // The document must belong to the organization and not be in the trash
    // (default scope), and be linked to this customer.
    const document = await this.documentModel.findOne({
      where: { id: documentId, organizationId },
      attributes: ['id', 'name'],
      transaction,
    });
    const link = document
      ? await this.customerDocumentModel.findOne({
          where: { customerId, documentId },
          transaction,
        })
      : null;
    if (!document || !link) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.documents.notFound');
    }
    // Same department ACL as linking: a member who cannot see the document
    // cannot share it either (same 404, so its existence is not revealed)
    const access = await this.checkDocumentAccessUseCase.execute(
      { organizationId, documentId, userId },
      transaction,
    );
    if (!access.hasAccess) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.documents.notFound');
    }

    const versionId = await findLatestVersionId(
      this.versionModel,
      documentId,
      transaction,
    );

    await link.update(
      {
        visibleInPortal: true,
        portalVersionId: versionId,
        portalSignedVersionId: null,
        sharedAt: new Date(),
        sharedByMemberId: memberId,
      },
      { transaction },
    );

    await this.auditService.log(
      {
        organizationId,
        userId,
        memberId,
        action: AuditAction.SHARE,
        resourceType: AuditResourceType.CUSTOMER,
        resourceId: customerId,
        metadata: {
          details: {
            portalShare: 'shared',
            documentId,
            documentName: document.name,
            versionId,
          },
        },
      },
      transaction,
    );

    let email: {
      to: string;
      slug: string;
      organizationName: string;
      customerName: string;
    } | null = null;
    if (params.notify) {
      const account = await this.accountModel.findOne({
        where: { customerId, organizationId, status: 'active' },
        attributes: ['email'],
        transaction,
      });
      const organization = account
        ? await this.organizationModel.findByPk(organizationId, {
            attributes: ['name', 'slug'],
            transaction,
          })
        : null;
      if (account && organization) {
        email = {
          to: account.email,
          slug: organization.slug,
          organizationName: organization.name,
          customerName: customer.name,
        };
      }
    }

    return {
      response: {
        id: link.id,
        customerId,
        documentId,
        visibleInPortal: true,
        portalVersionId: link.portalVersionId,
        sharedAt: link.sharedAt,
      },
      email,
    };
  }
}
