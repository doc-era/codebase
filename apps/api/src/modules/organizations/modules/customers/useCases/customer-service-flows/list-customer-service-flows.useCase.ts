import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../../database/models/customer.model';
import CustomerServiceFlow from '../../../../../../database/models/customer-service-flow.model';
import ServiceFlow from '../../../../../../database/models/service-flow.model';
import ServiceFlowStep from '../../../../../../database/models/service-flow-step.model';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';

type Params = {
  organizationId: string;
  customerId: string;
  userId: string;
  page?: number;
  limit?: number;
};

type Response = {
  data: Array<{
    id: string;
    customerId: string;
    serviceFlowId: string;
    name: string;
    currentStepId: string | null;
    serviceFlow: {
      id: string;
      name: string;
      description: string | null;
    };
    currentStep: {
      id: string;
      name: string;
    } | null;
    createdAt: Date;
    updatedAt: Date;
  }>;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

@Injectable()
export class ListCustomerServiceFlowsUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(ListCustomerServiceFlowsUseCase.name);

  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(CustomerServiceFlow)
    private readonly customerServiceFlowModel: typeof CustomerServiceFlow,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, customerId, userId, page = 1, limit = 10 } = params;

    // Verify member exists
    await this.getCurrentMemberUseCase.execute({
      userId,
      organizationId,
    });

    // Verify customer exists
    const customer = await this.customerModel.findOne({
      where: {
        id: customerId,
        organizationId,
        deletedAt: null,
      },
    });

    if (!customer) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.customers.notFound');
    }

    // Calculate offset
    const offset = (page - 1) * limit;

    // Query with pagination
    const { rows, count } = await this.customerServiceFlowModel.findAndCountAll(
      {
        where: {
          customerId,
          deletedAt: null,
        },
        include: [
          {
            model: ServiceFlow,
            as: 'serviceFlow',
            attributes: ['id', 'name', 'description'],
          },
          {
            model: ServiceFlowStep,
            as: 'currentStep',
            attributes: ['id', 'name'],
            required: false,
          },
        ],
        order: [['createdAt', 'DESC']],
        limit,
        offset,
      },
    );

    // Calculate total pages
    const totalPages = Math.ceil(count / limit);

    return {
      data: rows.map((customerServiceFlow) => ({
        id: customerServiceFlow.id,
        customerId: customerServiceFlow.customerId,
        serviceFlowId: customerServiceFlow.serviceFlowId,
        name: customerServiceFlow.name,
        currentStepId: customerServiceFlow.currentStepId,
        serviceFlow: {
          id: customerServiceFlow.serviceFlow.id,
          name: customerServiceFlow.serviceFlow.name,
          description: customerServiceFlow.serviceFlow.description,
        },
        currentStep: customerServiceFlow.currentStep
          ? {
              id: customerServiceFlow.currentStep.id,
              name: customerServiceFlow.currentStep.name,
            }
          : null,
        createdAt: customerServiceFlow.createdAt,
        updatedAt: customerServiceFlow.updatedAt,
      })),
      pagination: {
        page,
        limit,
        total: count,
        totalPages,
      },
    };
  }
}
