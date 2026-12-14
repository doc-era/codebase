import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import ServiceFlow from '../../../../../../database/models/service-flow.model';
import ServiceFlowStep from '../../../../../../database/models/service-flow-step.model';
import ServiceFlowStepDocument from '../../../../../../database/models/service-flow-step-document.model';
import ServiceFlowStepDependency from '../../../../../../database/models/service-flow-step-dependency.model';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';

type Params = {
  organizationId: string;
  serviceFlowId: string;
  stepId: string;
  userId: string;
};

type Response = {
  id: string;
  serviceFlowId: string;
  name: string;
  description: string | null;
  lexorank: string;
  isActive: boolean;
  documents: Array<{
    id: string;
    name: string;
    isRequired: boolean;
  }>;
  dependencies: Array<{
    id: string;
    dependsOnStepId: string;
  }>;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class GetServiceFlowStepUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(GetServiceFlowStepUseCase.name);

  constructor(
    @InjectModel(ServiceFlow)
    private readonly serviceFlowModel: typeof ServiceFlow,
    @InjectModel(ServiceFlowStep)
    private readonly serviceFlowStepModel: typeof ServiceFlowStep,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, serviceFlowId, stepId, userId } = params;

    // Verify member exists
    await this.getCurrentMemberUseCase.execute({
      userId,
      organizationId,
    });

    // Verify service flow exists
    const serviceFlow = await this.serviceFlowModel.findOne({
      where: {
        id: serviceFlowId,
        organizationId,
        deletedAt: null,
      },
    });

    if (!serviceFlow) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.customers.serviceFlows.notFound',
      );
    }

    // Get step with documents and dependencies
    const step = await this.serviceFlowStepModel.findOne({
      where: {
        id: stepId,
        serviceFlowId,
        deletedAt: null,
      },
      include: [
        {
          model: ServiceFlowStepDocument,
          as: 'documents',
          required: false,
        },
        {
          model: ServiceFlowStepDependency,
          as: 'dependencies',
          required: false,
        },
      ],
    });

    if (!step) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.customers.serviceFlows.stepNotFound',
      );
    }

    return {
      id: step.id,
      serviceFlowId: step.serviceFlowId,
      name: step.name,
      description: step.description,
      lexorank: step.lexorank,
      isActive: step.isActive,
      documents: step.documents.map((doc) => ({
        id: doc.id,
        name: doc.name,
        isRequired: doc.isRequired,
      })),
      dependencies: step.dependencies.map((dep) => ({
        id: dep.id,
        dependsOnStepId: dep.dependsOnStepId,
      })),
      createdAt: step.createdAt,
      updatedAt: step.updatedAt,
    };
  }
}
