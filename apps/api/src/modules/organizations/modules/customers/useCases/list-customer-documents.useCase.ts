import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../database/models/customer.model';
import CustomerDocument from '../../../../../database/models/customer-document.model';
import Document from '../../../../../database/models/document.model';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';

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
      throw new NotFoundException('Cliente não encontrado');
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

    return {
      data: links.map((link) => ({
        id: link.id,
        documentId: link.documentId,
        documentName: (link.document as any)?.name || '',
        linkedAt: link.createdAt,
      })),
    };
  }
}
