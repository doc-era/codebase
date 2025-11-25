import {
  Injectable,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import ServiceFlow from '../../../../../../database/models/service-flow.model';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';

type Params = {
  organizationId: string;
  serviceFlowId: string;
  name?: string;
  description?: string;
  isActive?: boolean;
  updatedByUserId: string;
};

type Response = {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  isActive: boolean;
  updatedAt: Date;
};

@Injectable()
export class UpdateServiceFlowUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(UpdateServiceFlowUseCase.name);

  constructor(
    @InjectModel(ServiceFlow)
    private readonly serviceFlowModel: typeof ServiceFlow,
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

    // Find service flow
    const serviceFlow = await this.serviceFlowModel.findOne({
      where: {
        id: serviceFlowId,
        organizationId,
        deletedAt: null,
      },
      transaction,
    });

    if (!serviceFlow) {
      throw new NotFoundException('Fluxo de serviço não encontrado');
    }

    // Update fields
    const updateData: any = {};
    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (isActive !== undefined) updateData.isActive = isActive;

    await serviceFlow.update(updateData, { transaction });

    return {
      id: serviceFlow.id,
      organizationId: serviceFlow.organizationId,
      name: serviceFlow.name,
      description: serviceFlow.description,
      isActive: serviceFlow.isActive,
      updatedAt: serviceFlow.updatedAt,
    };
  }
}

