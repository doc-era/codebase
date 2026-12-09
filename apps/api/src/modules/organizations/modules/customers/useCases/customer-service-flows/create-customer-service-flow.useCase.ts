import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Op } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../../database/models/customer.model';
import ServiceFlow from '../../../../../../database/models/service-flow.model';
import ServiceFlowStep from '../../../../../../database/models/service-flow-step.model';
import ServiceFlowStepDependency from '../../../../../../database/models/service-flow-step-dependency.model';
import CustomerServiceFlow from '../../../../../../database/models/customer-service-flow.model';
import CustomerServiceFlowStep from '../../../../../../database/models/customer-service-flow-step.model';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';
import { EnsureServiceFlowFolderUseCase } from '../folders/ensure-service-flow-folder.useCase';

type Params = {
  organizationId: string;
  customerId: string;
  serviceFlowId: string;
  name?: string;
  userId: string;
};

type Response = {
  id: string;
  customerId: string;
  serviceFlowId: string;
  name: string;
  currentStepId: string | null;
  folderId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class CreateCustomerServiceFlowUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(CreateCustomerServiceFlowUseCase.name);

  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(ServiceFlow)
    private readonly serviceFlowModel: typeof ServiceFlow,
    @InjectModel(ServiceFlowStep)
    private readonly serviceFlowStepModel: typeof ServiceFlowStep,
    @InjectModel(ServiceFlowStepDependency)
    private readonly serviceFlowStepDependencyModel: typeof ServiceFlowStepDependency,
    @InjectModel(CustomerServiceFlow)
    private readonly customerServiceFlowModel: typeof CustomerServiceFlow,
    @InjectModel(CustomerServiceFlowStep)
    private readonly customerServiceFlowStepModel: typeof CustomerServiceFlowStep,
    private readonly sequelize: Sequelize,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
    private readonly ensureServiceFlowFolderUseCase: EnsureServiceFlowFolderUseCase,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const { organizationId, customerId, serviceFlowId, name, userId } = params;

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
      transaction,
    });

    if (!customer) {
      throw new NotFoundException('Cliente não encontrado');
    }

    // Verify service flow exists
    const serviceFlow = await this.serviceFlowModel.findOne({
      where: {
        id: serviceFlowId,
        organizationId,
        deletedAt: null,
        isActive: true,
      },
      transaction,
    });

    if (!serviceFlow) {
      throw new NotFoundException('Fluxo de serviço não encontrado ou inativo');
    }

    // Get all steps for this service flow
    const allSteps = await this.serviceFlowStepModel.findAll({
      where: {
        serviceFlowId,
        deletedAt: null,
        isActive: true,
      },
      order: [['lexorank', 'ASC']],
      transaction,
    });

    if (allSteps.length === 0) {
      throw new NotFoundException(
        'O fluxo de serviço não possui steps configurados',
      );
    }

    // Get all dependencies for this service flow
    const allDependencies = await this.serviceFlowStepDependencyModel.findAll({
      where: {
        stepId: {
          [Op.in]: allSteps.map((s) => s.id),
        },
      },
      transaction,
    });

    // Find first step without dependencies (no step depends on it)
    const stepsWithDependencies = new Set(
      allDependencies.map((dep) => dep.stepId),
    );

    const firstStep = allSteps.find(
      (step) => !stepsWithDependencies.has(step.id),
    );

    if (!firstStep) {
      throw new NotFoundException(
        'Não foi possível encontrar um step inicial. Todos os steps possuem dependências.',
      );
    }

    // Generate default name if not provided
    const finalName = name || `${customer.name} - ${serviceFlow.name}`;

    // Create customer service flow
    const customerServiceFlow = await this.customerServiceFlowModel.create(
      {
        customerId,
        serviceFlowId,
        name: finalName,
        currentStepId: firstStep.id,
      },
      { transaction },
    );

    // Create first customer service flow step
    await this.customerServiceFlowStepModel.create(
      {
        customerServiceFlowId: customerServiceFlow.id,
        serviceFlowStepId: firstStep.id,
      },
      { transaction },
    );

    // Service folder inside the client folder (no-op when the option is off)
    const folderId = await this.ensureServiceFlowFolderUseCase.execute(
      {
        organizationId,
        customerServiceFlowId: customerServiceFlow.id,
        userId,
      },
      transaction,
    );

    return {
      id: customerServiceFlow.id,
      customerId: customerServiceFlow.customerId,
      serviceFlowId: customerServiceFlow.serviceFlowId,
      name: customerServiceFlow.name,
      currentStepId: customerServiceFlow.currentStepId,
      folderId,
      createdAt: customerServiceFlow.createdAt,
      updatedAt: customerServiceFlow.updatedAt,
    };
  }
}
