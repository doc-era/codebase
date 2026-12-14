import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import ServiceFlow from '../../../../../../database/models/service-flow.model';
import ServiceFlowStep from '../../../../../../database/models/service-flow-step.model';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';
import { LexorankService } from '../../services/lexorank.service';

type Params = {
  organizationId: string;
  serviceFlowId: string;
  stepIds: string[]; // Array of step IDs in the desired order
  updatedByUserId: string;
};

type Response = void;

@Injectable()
export class ReorderServiceFlowStepsUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(ReorderServiceFlowStepsUseCase.name);

  constructor(
    @InjectModel(ServiceFlow)
    private readonly serviceFlowModel: typeof ServiceFlow,
    @InjectModel(ServiceFlowStep)
    private readonly serviceFlowStepModel: typeof ServiceFlowStep,
    private readonly sequelize: Sequelize,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
    private readonly lexorankService: LexorankService,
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

    const { organizationId, serviceFlowId, stepIds, updatedByUserId } = params;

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

    if (stepIds.length === 0) {
      return; // Nothing to reorder
    }

    // Get all steps for this service flow
    const allSteps = await this.serviceFlowStepModel.findAll({
      where: {
        serviceFlowId,
        deletedAt: null,
      },
      transaction,
    });

    // Validate no duplicate IDs first
    if (new Set(stepIds).size !== stepIds.length) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.serviceFlows.duplicateOrderIds',
      );
    }

    // Validate all step IDs belong to this service flow
    const stepIdsSet = new Set(stepIds);
    const foundSteps = allSteps.filter((step) => stepIdsSet.has(step.id));

    if (foundSteps.length !== stepIds.length) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.serviceFlows.stepsNotInFlow',
      );
    }

    // Generate new ranks
    const reorderedItems = this.lexorankService.reorderItems(
      foundSteps.map((step) => ({
        id: step.id,
        lexorank: step.lexorank,
      })),
      stepIds,
    );

    // Update ranks
    for (const item of reorderedItems) {
      await this.serviceFlowStepModel.update(
        { lexorank: item.newRank },
        {
          where: {
            id: item.id,
            serviceFlowId,
          },
          transaction,
        },
      );
    }
  }
}
