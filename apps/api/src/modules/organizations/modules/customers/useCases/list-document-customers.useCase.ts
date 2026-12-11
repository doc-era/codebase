import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../database/models/document.model';
import CustomerDocument from '../../../../../database/models/customer-document.model';
import Customer from '../../../../../database/models/customer.model';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';
import { CheckDocumentAccessUseCase } from '../../documents/useCases/check-document-access.useCase';
import { AppException } from '../../../../../shared/i18n/app.exception';

type Params = {
  organizationId: string;
  documentId: string;
  userId: string;
};

type Response = Array<{
  id: string;
  customerId: string;
  customerName: string;
  linkedAt: Date;
}>;

@Injectable()
export class ListDocumentCustomersUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(ListDocumentCustomersUseCase.name);

  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(CustomerDocument)
    private readonly customerDocumentModel: typeof CustomerDocument,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
    private readonly checkDocumentAccessUseCase: CheckDocumentAccessUseCase,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, documentId, userId } = params;

    // Verify member belongs to organization
    await this.getCurrentMemberUseCase.execute({
      userId,
      organizationId,
    });

    // Verify document exists and user has access
    const accessCheck = await this.checkDocumentAccessUseCase.execute({
      organizationId,
      documentId,
      userId,
    });

    if (!accessCheck.hasAccess) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.customers.documentNotFoundOrNoAccess',
      );
    }

    // Get linked customers
    const links = await this.customerDocumentModel.findAll({
      where: {
        documentId,
      },
      include: [
        {
          model: Customer,
          attributes: ['id', 'name'],
        },
      ],
      order: [['createdAt', 'DESC']],
    });

    return links.map((link) => ({
      id: link.id,
      customerId: link.customerId,
      customerName: (link.customer as any)?.name || '',
      linkedAt: link.createdAt,
    }));
  }
}
