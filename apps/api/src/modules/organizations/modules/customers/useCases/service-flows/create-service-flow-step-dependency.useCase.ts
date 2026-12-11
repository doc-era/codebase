import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import ServiceFlow from '../../../../../../database/models/service-flow.model';
import ServiceFlowStep from '../../../../../../database/models/service-flow-step.model';
import ServiceFlowStepDependency from '../../../../../../database/models/service-flow-step-dependency.model';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';

type Params = {
  organizationId: string;
  serviceFlowId: string;
  stepId: string;
  dependsOnStepId: string;
  createdByUserId: string;
};

type Response = {
  id: string;
  stepId: string;
  dependsOnStepId: string;
  createdAt: Date;
};

@Injectable()
export class CreateServiceFlowStepDependencyUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(
    CreateServiceFlowStepDependencyUseCase.name,
  );

  constructor(
    @InjectModel(ServiceFlow)
    private readonly serviceFlowModel: typeof ServiceFlow,
    @InjectModel(ServiceFlowStep)
    private readonly serviceFlowStepModel: typeof ServiceFlowStep,
    @InjectModel(ServiceFlowStepDependency)
    private readonly serviceFlowStepDependencyModel: typeof ServiceFlowStepDependency,
    private readonly sequelize: Sequelize,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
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

    const {
      organizationId,
      serviceFlowId,
      stepId,
      dependsOnStepId,
      createdByUserId,
    } = params;

    // Verify member exists
    await this.getCurrentMemberUseCase.execute({
      userId: createdByUserId,
      organizationId,
    });

    // Verify service flow exists
    const serviceFlow = await this.serviceFlowModel.findOne({
      where: {
        id: serviceFlowId,
        organizationId,
        deletedAt: null,
      },
      transaction,
    });

    if (!serviceFlow) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.customers.serviceFlows.notFound',
      );
    }

    // Prevent self-dependency
    if (stepId === dependsOnStepId) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.serviceFlows.selfDependency',
      );
    }

    // Verify both steps exist and belong to the service flow
    const [step, dependsOnStep] = await Promise.all([
      this.serviceFlowStepModel.findOne({
        where: {
          id: stepId,
          serviceFlowId,
          deletedAt: null,
        },
        transaction,
      }),
      this.serviceFlowStepModel.findOne({
        where: {
          id: dependsOnStepId,
          serviceFlowId,
          deletedAt: null,
        },
        transaction,
      }),
    ]);

    if (!step) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.customers.serviceFlows.stepNotFound',
      );
    }

    if (!dependsOnStep) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.customers.serviceFlows.predecessorNotFound',
      );
    }

    // Check if dependency already exists
    const existingDependency =
      await this.serviceFlowStepDependencyModel.findOne({
        where: {
          stepId,
          dependsOnStepId,
        },
        transaction,
      });

    if (existingDependency) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.serviceFlows.dependencyExists',
      );
    }

    // Create dependency
    const dependency = await this.serviceFlowStepDependencyModel.create(
      {
        stepId,
        dependsOnStepId,
      },
      { transaction },
    );

    return {
      id: dependency.id,
      stepId: dependency.stepId,
      dependsOnStepId: dependency.dependsOnStepId,
      createdAt: dependency.createdAt,
    };
  }
}
