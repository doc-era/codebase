import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../database/models/customer.model';
import CustomerDocument from '../../../../../database/models/customer-document.model';
import Document from '../../../../../database/models/document.model';
import DocumentVersion from '../../../../../database/models/document-version.model';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';
import { AppException } from '../../../../../shared/i18n/app.exception';

type Params = {
  organizationId: string;
  customerId: string;
  userId: string;
};

type Response = {
  data: Array<{
    id: string;
    documentId: string;
    documentName: string;
    linkedAt: Date;
    visibleInPortal: boolean;
    portalVersionId: string | null;
    latestVersionId: string;
    portalOutdated: boolean;
  }>;
};

@Injectable()
export class ListCustomerDocumentsUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(ListCustomerDocumentsUseCase.name);

  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(CustomerDocument)
    private readonly customerDocumentModel: typeof CustomerDocument,
    @InjectModel(DocumentVersion)
    private readonly versionModel: typeof DocumentVersion,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, customerId, userId } = params;

    // Verify member belongs to organization
    await this.getCurrentMemberUseCase.execute({
      userId,
      organizationId,
    });

    // Verify customer exists
    const customer = await this.customerModel.findOne({
      where: {
        id: customerId,
        organizationId,
      },
    });

    if (!customer) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.customers.notFound');
    }

    // Get linked documents
    const links = await this.customerDocumentModel.findAll({
      where: {
        customerId,
      },
      include: [
        {
          model: Document,
          attributes: ['id', 'name'],
        },
      ],
      order: [['createdAt', 'DESC']],
    });

    // Latest (highest numbered) version of each linked document
    const versions = links.length
      ? await this.versionModel.findAll({
          where: { documentId: links.map((link) => link.documentId) },
          attributes: ['id', 'documentId', 'versionNumber'],
          order: [['versionNumber', 'DESC']],
        })
      : [];
    const latestByDocument = new Map<string, string>();
    for (const version of versions) {
      if (!latestByDocument.has(version.documentId)) {
        latestByDocument.set(version.documentId, version.id);
      }
    }

    return {
      data: links.map((link) => {
        const latestVersionId = latestByDocument.get(link.documentId) ?? '';
        return {
          id: link.id,
          documentId: link.documentId,
          documentName: (link.document as any)?.name || '',
          linkedAt: link.createdAt,
          visibleInPortal: link.visibleInPortal,
          portalVersionId: link.portalVersionId,
          latestVersionId,
          portalOutdated:
            link.visibleInPortal &&
            !!link.portalVersionId &&
            link.portalVersionId !== latestVersionId,
        };
      }),
    };
  }
}
