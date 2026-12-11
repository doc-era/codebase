import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../../database/models/customer.model';
import CustomerServiceFlow from '../../../../../../database/models/customer-service-flow.model';
import CustomerServiceFlowStep from '../../../../../../database/models/customer-service-flow-step.model';
import CustomerServiceFlowStepDocument from '../../../../../../database/models/customer-service-flow-step-document.model';
import ServiceFlow from '../../../../../../database/models/service-flow.model';
import ServiceFlowStep from '../../../../../../database/models/service-flow-step.model';
import ServiceFlowStepDependency from '../../../../../../database/models/service-flow-step-dependency.model';
import ServiceFlowStepDocument from '../../../../../../database/models/service-flow-step-document.model';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';

type Params = {
  organizationId: string;
  customerId: string;
  customerServiceFlowId: string;
  userId: string;
};

type Response = {
  id: string;
  customerId: string;
  serviceFlowId: string;
  name: string;
  currentStepId: string | null;
  folderId: string | null;
  serviceFlow: {
    id: string;
    name: string;
    description: string | null;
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
        isUploaded: boolean;
        uploadedDocumentId?: string;
        uploadedVersionId?: string;
      }>;
      status: 'not_started' | 'current' | 'completed';
    }>;
  };
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class GetCustomerServiceFlowUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(GetCustomerServiceFlowUseCase.name);

  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(CustomerServiceFlow)
    private readonly customerServiceFlowModel: typeof CustomerServiceFlow,
    @InjectModel(CustomerServiceFlowStep)
    private readonly customerServiceFlowStepModel: typeof CustomerServiceFlowStep,
    @InjectModel(CustomerServiceFlowStepDocument)
    private readonly customerServiceFlowStepDocumentModel: typeof CustomerServiceFlowStepDocument,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, customerId, customerServiceFlowId, userId } =
      params;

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
    });

    if (!customer) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.customers.notFound');
    }

    // Get customer service flow with service flow and steps
    const customerServiceFlow = await this.customerServiceFlowModel.findOne({
      where: {
        id: customerServiceFlowId,
        customerId,
        deletedAt: null,
      },
      include: [
        {
          model: ServiceFlow,
          as: 'serviceFlow',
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
        },
      ],
    });

    if (!customerServiceFlow) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.customers.serviceFlowNotFound',
      );
    }

    // Get all customer service flow steps for this flow
    const customerSteps = await this.customerServiceFlowStepModel.findAll({
      where: {
        customerServiceFlowId: customerServiceFlow.id,
        deletedAt: null,
      },
    });

    const completedStepIds = new Set(
      customerSteps.map((cs) => cs.serviceFlowStepId),
    );

    // Get all uploaded documents for customer steps
    const customerStepIds = customerSteps.map((cs) => cs.id);
    const uploadedDocuments =
      customerStepIds.length > 0
        ? await this.customerServiceFlowStepDocumentModel.findAll({
            where: {
              customerServiceFlowStepId: {
                [Op.in]: customerStepIds,
              },
            },
          })
        : [];

    // Create a map: serviceFlowStepDocumentId -> uploaded document info
    const uploadedDocumentsMap = new Map<
      string,
      { documentId: string; versionId: string }
    >();
    uploadedDocuments.forEach((doc) => {
      uploadedDocumentsMap.set(doc.serviceFlowStepDocumentId, {
        documentId: doc.documentId,
        versionId: doc.versionId,
      });
    });

    // Map steps with status
    const stepsWithStatus = customerServiceFlow.serviceFlow.steps.map(
      (step) => {
        const hasCustomerStep = completedStepIds.has(step.id);
        const isCurrent = customerServiceFlow.currentStepId === step.id;

        let status: 'not_started' | 'current' | 'completed';
        if (!hasCustomerStep) {
          status = 'not_started';
        } else if (isCurrent) {
          status = 'current';
        } else {
          status = 'completed';
        }

        // Log for debugging
        this.logger.debug(
          `Step ${step.id} (${step.name}): hasCustomerStep=${hasCustomerStep}, isCurrent=${isCurrent}, currentStepId=${customerServiceFlow.currentStepId}, status=${status}`,
        );

        return {
          id: step.id,
          name: step.name,
          description: step.description,
          lexorank: step.lexorank,
          isActive: step.isActive,
          dependencies: step.dependencies.map((dep) => ({
            id: dep.id,
            dependsOnStepId: dep.dependsOnStepId,
          })),
          documents: step.documents.map((doc) => {
            const uploadedDoc = uploadedDocumentsMap.get(doc.id);
            return {
              id: doc.id,
              name: doc.name,
              isRequired: doc.isRequired,
              isUploaded: !!uploadedDoc,
              uploadedDocumentId: uploadedDoc?.documentId,
              uploadedVersionId: uploadedDoc?.versionId,
            };
          }),
          status,
        };
      },
    );

    return {
      id: customerServiceFlow.id,
      customerId: customerServiceFlow.customerId,
      serviceFlowId: customerServiceFlow.serviceFlowId,
      name: customerServiceFlow.name,
      currentStepId: customerServiceFlow.currentStepId,
      folderId: customerServiceFlow.folderId,
      serviceFlow: {
        id: customerServiceFlow.serviceFlow.id,
        name: customerServiceFlow.serviceFlow.name,
        description: customerServiceFlow.serviceFlow.description,
        steps: stepsWithStatus,
      },
      createdAt: customerServiceFlow.createdAt,
      updatedAt: customerServiceFlow.updatedAt,
    };
  }
}
