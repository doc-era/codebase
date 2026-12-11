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
  name: string;
  description?: string;
  isActive?: boolean;
  position?: number; // Optional position to insert at
  createdByUserId: string;
};

type Response = {
  id: string;
  serviceFlowId: string;
  name: string;
  description: string | null;
  lexorank: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class CreateServiceFlowStepUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(CreateServiceFlowStepUseCase.name);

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

    const {
      organizationId,
      serviceFlowId,
      name,
      description,
      isActive = true,
      position,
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

    // Get existing steps ordered by lexorank
    const existingSteps = await this.serviceFlowStepModel.findAll({
      where: {
        serviceFlowId,
        deletedAt: null,
      },
      order: [['lexorank', 'ASC']],
      transaction,
    });

    // Generate lexorank
    let lexorank: string;
    if (position !== undefined && position >= 0) {
      lexorank = this.lexorankService.generateRankForPosition(
        existingSteps,
        position,
      );
    } else {
      // Insert at the end
      if (existingSteps.length === 0) {
        lexorank = this.lexorankService.generateInitialRank();
      } else {
        const lastRank = existingSteps[existingSteps.length - 1].lexorank;
        lexorank = this.lexorankService.generateRankBetween(lastRank, null);
      }
    }

    // Get member ID
    const createdByMemberId = await this.getCurrentMemberUseCase.execute({
      userId: createdByUserId,
      organizationId,
    });

    // Create step
    const step = await this.serviceFlowStepModel.create(
      {
        serviceFlowId,
        name,
        description: description || null,
        lexorank,
        isActive,
        createdByMemberId,
      },
      { transaction },
    );

    return {
      id: step.id,
      serviceFlowId: step.serviceFlowId,
      name: step.name,
      description: step.description,
      lexorank: step.lexorank,
      isActive: step.isActive,
      createdAt: step.createdAt,
      updatedAt: step.updatedAt,
    };
  }
}
