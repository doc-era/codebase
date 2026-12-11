import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import ServiceFlow from '../../../../../../database/models/service-flow.model';
import ServiceFlowStep from '../../../../../../database/models/service-flow-step.model';
import ServiceFlowStepDocument from '../../../../../../database/models/service-flow-step-document.model';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';

type Params = {
  organizationId: string;
  serviceFlowId: string;
  stepId: string;
  userId: string;
};

type Response = {
  data: Array<{
    id: string;
    name: string;
    isRequired: boolean;
    createdAt: Date;
    updatedAt: Date;
  }>;
};

@Injectable()
export class ListServiceFlowStepDocumentsUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(
    ListServiceFlowStepDocumentsUseCase.name,
  );

  constructor(
    @InjectModel(ServiceFlow)
    private readonly serviceFlowModel: typeof ServiceFlow,
    @InjectModel(ServiceFlowStep)
    private readonly serviceFlowStepModel: typeof ServiceFlowStep,
    @InjectModel(ServiceFlowStepDocument)
    private readonly serviceFlowStepDocumentModel: typeof ServiceFlowStepDocument,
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

    // Verify step exists
    const step = await this.serviceFlowStepModel.findOne({
      where: {
        id: stepId,
        serviceFlowId,
        deletedAt: null,
      },
    });

    if (!step) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.customers.serviceFlows.stepNotFound',
      );
    }

    // Get documents
    const documents = await this.serviceFlowStepDocumentModel.findAll({
      where: {
        stepId,
      },
      order: [['createdAt', 'ASC']],
    });

    return {
      data: documents.map((doc) => ({
        id: doc.id,
        name: doc.name,
        isRequired: doc.isRequired,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
      })),
    };
  }
}
