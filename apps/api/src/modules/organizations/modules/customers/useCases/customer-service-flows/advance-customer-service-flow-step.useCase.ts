import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Op } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import CustomerServiceFlow from '../../../../../../database/models/customer-service-flow.model';
import CustomerServiceFlowStep from '../../../../../../database/models/customer-service-flow-step.model';
import CustomerServiceFlowStepDocument from '../../../../../../database/models/customer-service-flow-step-document.model';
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
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class AdvanceCustomerServiceFlowStepUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(
    AdvanceCustomerServiceFlowStepUseCase.name,
  );

  constructor(
    @InjectModel(CustomerServiceFlow)
    private readonly customerServiceFlowModel: typeof CustomerServiceFlow,
    @InjectModel(CustomerServiceFlowStep)
    private readonly customerServiceFlowStepModel: typeof CustomerServiceFlowStep,
    @InjectModel(CustomerServiceFlowStepDocument)
    private readonly customerServiceFlowStepDocumentModel: typeof CustomerServiceFlowStepDocument,
    @InjectModel(ServiceFlowStep)
    private readonly serviceFlowStepModel: typeof ServiceFlowStep,
    @InjectModel(ServiceFlowStepDependency)
    private readonly serviceFlowStepDependencyModel: typeof ServiceFlowStepDependency,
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

    const { organizationId, customerId, customerServiceFlowId, userId } =
      params;

    // Verify member exists
    await this.getCurrentMemberUseCase.execute({
      userId,
      organizationId,
    });

    // Get customer service flow with current step
    const customerServiceFlow = await this.customerServiceFlowModel.findOne({
      where: {
        id: customerServiceFlowId,
        customerId,
        deletedAt: null,
      },
      transaction,
    });

    if (!customerServiceFlow) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.customers.serviceFlowNotFound',
      );
    }

    if (!customerServiceFlow.currentStepId) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.serviceFlows.noCurrentStep',
      );
    }

    // Get current step
    const currentStep = await this.serviceFlowStepModel.findOne({
      where: {
        id: customerServiceFlow.currentStepId,
        serviceFlowId: customerServiceFlow.serviceFlowId,
        deletedAt: null,
        isActive: true,
      },
      transaction,
    });

    if (!currentStep) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.customers.serviceFlows.currentStepNotFound',
      );
    }

    // Verify customer service flow step exists
    const currentCustomerStep = await this.customerServiceFlowStepModel.findOne(
      {
        where: {
          customerServiceFlowId,
          serviceFlowStepId: currentStep.id,
          deletedAt: null,
        },
        transaction,
      },
    );

    if (!currentCustomerStep) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.customers.serviceFlows.customerStepNotFound',
      );
    }

    // Get all required documents for current step
    const requiredDocuments = await this.serviceFlowStepDocumentModel.findAll({
      where: {
        stepId: currentStep.id,
        isRequired: true,
      },
      transaction,
    });

    // Get all uploaded documents for current step
    const uploadedDocuments =
      await this.customerServiceFlowStepDocumentModel.findAll({
        where: {
          customerServiceFlowStepId: currentCustomerStep.id,
        },
        transaction,
      });

    const uploadedDocumentIds = new Set(
      uploadedDocuments.map((doc) => doc.serviceFlowStepDocumentId),
    );

    // Check if all required documents are uploaded
    const missingRequiredDocuments = requiredDocuments.filter(
      (doc) => !uploadedDocumentIds.has(doc.id),
    );

    if (missingRequiredDocuments.length > 0) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.serviceFlows.missingRequiredDocuments',
        { names: missingRequiredDocuments.map((d) => d.name).join(', ') },
      );
    }

    // Get all steps for this service flow
    // Note: We don't order by lexorank - we only consider dependencies
    const allSteps = await this.serviceFlowStepModel.findAll({
      where: {
        serviceFlowId: customerServiceFlow.serviceFlowId,
        deletedAt: null,
        isActive: true,
      },
      transaction,
    });

    // Get all customer service flow steps
    const customerSteps = await this.customerServiceFlowStepModel.findAll({
      where: {
        customerServiceFlowId,
        deletedAt: null,
      },
      transaction,
    });

    const completedStepIds = new Set(
      customerSteps.map((cs) => cs.serviceFlowStepId),
    );

    // Ensure current step is marked as completed (it will be after we advance)
    // This is important for dependency checking
    completedStepIds.add(currentStep.id);

    // Get all dependencies
    const allDependencies = await this.serviceFlowStepDependencyModel.findAll({
      where: {
        stepId: {
          [Op.in]: allSteps.map((s) => s.id),
        },
      },
      transaction,
    });

    // Find next step
    // Next step must have all dependencies satisfied (all dependsOnStepId are in completedStepIds)
    // We don't consider lexorank order, only dependencies
    let nextStep: ServiceFlowStep | null = null;

    this.logger.debug(
      `Finding next step for customer service flow ${customerServiceFlowId}. Current step: ${currentStep.id}. Completed steps: ${Array.from(completedStepIds).join(', ')}`,
    );

    for (const step of allSteps) {
      // Skip current step
      if (step.id === currentStep.id) {
        this.logger.debug(`Skipping current step: ${step.id}`);
        continue;
      }

      // Skip already completed steps
      if (completedStepIds.has(step.id)) {
        this.logger.debug(`Skipping already completed step: ${step.id}`);
        continue;
      }

      // Get dependencies for this step
      const stepDependencies = allDependencies.filter(
        (dep) => dep.stepId === step.id,
      );

      this.logger.debug(
        `Step ${step.id} (${step.name}) has ${stepDependencies.length} dependencies`,
      );

      // Check if all dependencies are satisfied
      const allDependenciesSatisfied = stepDependencies.every((dep) => {
        const isSatisfied = completedStepIds.has(dep.dependsOnStepId);
        if (!isSatisfied) {
          this.logger.debug(
            `Dependency ${dep.dependsOnStepId} for step ${step.id} is not satisfied`,
          );
        }
        return isSatisfied;
      });

      // If step has no dependencies, it's a candidate
      // If step has dependencies, all must be satisfied
      if (stepDependencies.length === 0 || allDependenciesSatisfied) {
        this.logger.debug(`Found next step: ${step.id} (${step.name})`);
        nextStep = step;
        break;
      }
    }

    if (!nextStep) {
      this.logger.debug('No next step found - flow will be completed');
    }

    // Update current step
    if (nextStep) {
      customerServiceFlow.currentStepId = nextStep.id;
      await customerServiceFlow.save({ transaction });

      // Create customer service flow step for next step if it doesn't exist
      const existingNextStep = await this.customerServiceFlowStepModel.findOne({
        where: {
          customerServiceFlowId,
          serviceFlowStepId: nextStep.id,
          deletedAt: null,
        },
        transaction,
      });

      if (!existingNextStep) {
        await this.customerServiceFlowStepModel.create(
          {
            customerServiceFlowId,
            serviceFlowStepId: nextStep.id,
          },
          { transaction },
        );
      }
    } else {
      // No next step - flow is complete
      customerServiceFlow.currentStepId = null;
      await customerServiceFlow.save({ transaction });
    }

    return {
      id: customerServiceFlow.id,
      customerId: customerServiceFlow.customerId,
      serviceFlowId: customerServiceFlow.serviceFlowId,
      name: customerServiceFlow.name,
      currentStepId: customerServiceFlow.currentStepId,
      createdAt: customerServiceFlow.createdAt,
      updatedAt: customerServiceFlow.updatedAt,
    };
  }
}
