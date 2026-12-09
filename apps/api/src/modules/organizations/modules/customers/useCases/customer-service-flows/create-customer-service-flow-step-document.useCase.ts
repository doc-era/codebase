import {
  Injectable,
  NotFoundException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../../database/models/customer.model';
import CustomerServiceFlow from '../../../../../../database/models/customer-service-flow.model';
import CustomerServiceFlowStep from '../../../../../../database/models/customer-service-flow-step.model';
import CustomerServiceFlowStepDocument from '../../../../../../database/models/customer-service-flow-step-document.model';
import ServiceFlowStep from '../../../../../../database/models/service-flow-step.model';
import ServiceFlowStepDocument from '../../../../../../database/models/service-flow-step-document.model';
import Document from '../../../../../../database/models/document.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';
import { CheckDocumentAccessUseCase } from '../../../documents/useCases/check-document-access.useCase';
import { CreateCustomerDocumentLinkUseCase } from '../create-customer-document-link.useCase';

type Params = {
  organizationId: string;
  customerId: string;
  customerServiceFlowId: string;
  stepId: string;
  serviceFlowStepDocumentId: string;
  documentId: string;
  versionId: string;
  userId: string;
};

type Response = {
  id: string;
  customerServiceFlowStepId: string;
  serviceFlowStepDocumentId: string;
  documentId: string;
  versionId: string;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class CreateCustomerServiceFlowStepDocumentUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(
    CreateCustomerServiceFlowStepDocumentUseCase.name,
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
    @InjectModel(ServiceFlowStepDocument)
    private readonly serviceFlowStepDocumentModel: typeof ServiceFlowStepDocument,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentVersion)
    private readonly documentVersionModel: typeof DocumentVersion,
    private readonly sequelize: Sequelize,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
    private readonly checkDocumentAccessUseCase: CheckDocumentAccessUseCase,
    private readonly createCustomerDocumentLinkUseCase: CreateCustomerDocumentLinkUseCase,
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
      customerId,
      customerServiceFlowId,
      stepId,
      serviceFlowStepDocumentId,
      documentId,
      versionId,
      userId,
    } = params;

    // Verify member exists
    const memberId = await this.getCurrentMemberUseCase.execute(
      {
        userId,
        organizationId,
      },
      transaction,
    );

    // Verify customer service flow exists and belongs to a customer of this org
    const customerServiceFlow = await this.customerServiceFlowModel.findOne({
      where: {
        id: customerServiceFlowId,
        customerId,
        deletedAt: null,
      },
      include: [
        {
          model: Customer,
          where: { organizationId },
          attributes: [],
          required: true,
        },
      ],
      transaction,
    });

    if (!customerServiceFlow) {
      throw new NotFoundException('Contratação de serviço não encontrada');
    }

    // Verify service flow step exists
    const serviceFlowStep = await this.serviceFlowStepModel.findOne({
      where: {
        id: stepId,
        serviceFlowId: customerServiceFlow.serviceFlowId,
        deletedAt: null,
      },
      transaction,
    });

    if (!serviceFlowStep) {
      throw new NotFoundException('Step não encontrado');
    }

    // Verify service flow step document exists and belongs to step
    const serviceFlowStepDocument =
      await this.serviceFlowStepDocumentModel.findOne({
        where: {
          id: serviceFlowStepDocumentId,
          stepId,
        },
        transaction,
      });

    if (!serviceFlowStepDocument) {
      throw new NotFoundException(
        'Documento do step não encontrado ou não pertence ao step',
      );
    }

    // Verify customer service flow step exists
    const customerServiceFlowStep =
      await this.customerServiceFlowStepModel.findOne({
        where: {
          customerServiceFlowId,
          serviceFlowStepId: stepId,
          deletedAt: null,
        },
        transaction,
      });

    if (!customerServiceFlowStep) {
      throw new NotFoundException(
        'Step do cliente não encontrado. O step precisa ser iniciado primeiro.',
      );
    }

    // Verify document exists and user has access
    const accessCheck = await this.checkDocumentAccessUseCase.execute({
      organizationId,
      documentId,
      userId,
    });

    if (!accessCheck.hasAccess) {
      throw new NotFoundException('Documento não encontrado ou sem acesso');
    }

    // Verify document exists
    const document = await this.documentModel.findOne({
      where: {
        id: documentId,
        organizationId,
      },
      transaction,
    });

    if (!document) {
      throw new NotFoundException('Documento não encontrado');
    }

    // Verify version exists and belongs to document
    const version = await this.documentVersionModel.findOne({
      where: {
        id: versionId,
        documentId,
        deletedAt: null,
      },
      transaction,
    });

    if (!version) {
      throw new NotFoundException(
        'Versão do documento não encontrada ou não pertence ao documento',
      );
    }

    // Check if link already exists
    const existingLink =
      await this.customerServiceFlowStepDocumentModel.findOne({
        where: {
          customerServiceFlowStepId: customerServiceFlowStep.id,
          serviceFlowStepDocumentId,
        },
        transaction,
      });

    if (existingLink) {
      throw new ConflictException(
        'Documento já está vinculado a este step do cliente',
      );
    }

    // Create link
    const link = await this.customerServiceFlowStepDocumentModel.create(
      {
        customerServiceFlowStepId: customerServiceFlowStep.id,
        serviceFlowStepDocumentId,
        documentId,
        versionId,
      },
      { transaction },
    );

    // Step documents also show up in the client's document list
    await this.createCustomerDocumentLinkUseCase.execute(
      {
        organizationId,
        customerId,
        documentId,
        userId,
        memberId,
      },
      transaction,
    );

    return {
      id: link.id,
      customerServiceFlowStepId: link.customerServiceFlowStepId,
      serviceFlowStepDocumentId: link.serviceFlowStepDocumentId,
      documentId: link.documentId,
      versionId: link.versionId,
      createdAt: link.createdAt,
      updatedAt: link.updatedAt,
    };
  }
}
