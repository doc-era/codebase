import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import ServiceFlow from '../../../../../../database/models/service-flow.model';
import ServiceFlowStep from '../../../../../../database/models/service-flow-step.model';
import ServiceFlowStepDocument from '../../../../../../database/models/service-flow-step-document.model';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';

type Params = {
  organizationId: string;
  serviceFlowId: string;
  stepId: string;
  documentId: string;
  deletedByUserId: string;
};

type Response = void;

@Injectable()
export class DeleteServiceFlowStepDocumentUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(
    DeleteServiceFlowStepDocumentUseCase.name,
  );

  constructor(
    @InjectModel(ServiceFlow)
    private readonly serviceFlowModel: typeof ServiceFlow,
    @InjectModel(ServiceFlowStep)
    private readonly serviceFlowStepModel: typeof ServiceFlowStep,
    @InjectModel(ServiceFlowStepDocument)
    private readonly serviceFlowStepDocumentModel: typeof ServiceFlowStepDocument,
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
      documentId,
      deletedByUserId,
    } = params;

    // Verify member exists
    await this.getCurrentMemberUseCase.execute({
      userId: deletedByUserId,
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

    // Verify step exists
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

    // Find and delete document
    const document = await this.serviceFlowStepDocumentModel.findOne({
      where: {
        id: documentId,
        stepId,
      },
      transaction,
    });

    if (!document) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.documents.notFound');
    }

    await document.destroy({ transaction });
  }
}
