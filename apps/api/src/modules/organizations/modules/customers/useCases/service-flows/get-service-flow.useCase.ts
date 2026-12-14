import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import ServiceFlow from '../../../../../../database/models/service-flow.model';
import ServiceFlowStep from '../../../../../../database/models/service-flow-step.model';
import ServiceFlowStepDependency from '../../../../../../database/models/service-flow-step-dependency.model';
import ServiceFlowStepDocument from '../../../../../../database/models/service-flow-step-document.model';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';

type Params = {
  organizationId: string;
  serviceFlowId: string;
  userId: string;
};

type Response = {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  isActive: boolean;
  folderTemplate: string[];
  steps: Array<{
    id: string;
    name: string;
    description: string | null;
    lexorank: string;
    isActive: boolean;
    dependencies: Array<{
      id: string;
      dependsOnStepId: string;
    }>;
    documents: Array<{
      id: string;
      name: string;
      isRequired: boolean;
    }>;
  }>;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class GetServiceFlowUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(GetServiceFlowUseCase.name);

  constructor(
    @InjectModel(ServiceFlow)
    private readonly serviceFlowModel: typeof ServiceFlow,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, serviceFlowId, userId } = params;

    // Verify member exists
    await this.getCurrentMemberUseCase.execute({
      userId,
      organizationId,
    });

    // Get service flow with steps and dependencies
    const serviceFlow = await this.serviceFlowModel.findOne({
      where: {
        id: serviceFlowId,
        organizationId,
        deletedAt: null,
      },
      include: [
        {
          model: ServiceFlowStep,
          as: 'steps',
          where: { deletedAt: null },
          required: false,
          separate: true,
          order: [['lexorank', 'ASC']],
          include: [
            {
              model: ServiceFlowStepDependency,
              as: 'dependencies',
              required: false,
            },
            {
              model: ServiceFlowStepDocument,
              as: 'documents',
              required: false,
            },
          ],
        },
      ],
    });

    if (!serviceFlow) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.customers.serviceFlows.notFound',
      );
    }

    return {
      id: serviceFlow.id,
      organizationId: serviceFlow.organizationId,
      name: serviceFlow.name,
      description: serviceFlow.description,
      isActive: serviceFlow.isActive,
      folderTemplate: serviceFlow.folderTemplate,
      steps: serviceFlow.steps.map((step) => ({
        id: step.id,
        name: step.name,
        description: step.description,
        lexorank: step.lexorank,
        isActive: step.isActive,
        dependencies: step.dependencies.map((dep) => ({
          id: dep.id,
          dependsOnStepId: dep.dependsOnStepId,
        })),
        documents: step.documents.map((doc) => ({
          id: doc.id,
          name: doc.name,
          isRequired: doc.isRequired,
        })),
      })),
      createdAt: serviceFlow.createdAt,
      updatedAt: serviceFlow.updatedAt,
    };
  }
}
