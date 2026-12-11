import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import ServiceFlow from '../../../../../../database/models/service-flow.model';
import ServiceFlowStep from '../../../../../../database/models/service-flow-step.model';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';

type Params = {
  organizationId: string;
  serviceFlowId: string;
  stepId: string;
  name?: string;
  description?: string;
  isActive?: boolean;
  updatedByUserId: string;
};

type Response = {
  id: string;
  serviceFlowId: string;
  name: string;
  description: string | null;
  lexorank: string;
  isActive: boolean;
  updatedAt: Date;
};

@Injectable()
export class UpdateServiceFlowStepUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(UpdateServiceFlowStepUseCase.name);

  constructor(
    @InjectModel(ServiceFlow)
    private readonly serviceFlowModel: typeof ServiceFlow,
    @InjectModel(ServiceFlowStep)
    private readonly serviceFlowStepModel: typeof ServiceFlowStep,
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
      name,
      description,
      isActive,
      updatedByUserId,
    } = params;

    // Verify member exists
    await this.getCurrentMemberUseCase.execute({
      userId: updatedByUserId,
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

    // Find step
    const step = await this.serviceFlowStepModel.findOne({
      where: {
        id: stepId,
        serviceFlowId,
        deletedAt: null,
      },
      transaction,
    });

    if (!step) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.customers.serviceFlows.stepNotFound',
      );
    }

    // Update fields
    const updateData: any = {};
    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (isActive !== undefined) updateData.isActive = isActive;

    await step.update(updateData, { transaction });

    return {
      id: step.id,
      serviceFlowId: step.serviceFlowId,
      name: step.name,
      description: step.description,
      lexorank: step.lexorank,
      isActive: step.isActive,
      updatedAt: step.updatedAt,
    };
  }
}
