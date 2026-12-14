import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import ServiceFlow from '../../../../../../database/models/service-flow.model';
import Organization from '../../../../../../database/models/organization.model';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';
import { normalizeFolderTemplate } from '../../services/folder-template';

type Params = {
  organizationId: string;
  name: string;
  description?: string;
  isActive?: boolean;
  folderTemplate?: string[];
  createdByUserId: string;
};

type Response = {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  isActive: boolean;
  folderTemplate: string[];
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class CreateServiceFlowUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(CreateServiceFlowUseCase.name);

  constructor(
    @InjectModel(ServiceFlow)
    private readonly serviceFlowModel: typeof ServiceFlow,
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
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
      name,
      description,
      isActive = true,
      createdByUserId,
    } = params;

    const folderTemplate = normalizeFolderTemplate(params.folderTemplate ?? []);

    // Verify organization exists
    const organization = await this.organizationModel.findByPk(organizationId, {
      transaction,
    });
    if (!organization) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.portal.requests.organizationNotFound',
      );
    }

    // Get member ID from user ID
    const createdByMemberId = await this.getCurrentMemberUseCase.execute(
      {
        userId: createdByUserId,
        organizationId,
      },
      transaction,
    );

    // Create service flow
    const serviceFlow = await this.serviceFlowModel.create(
      {
        organizationId,
        name,
        description: description || null,
        isActive,
        folderTemplate,
        createdByMemberId,
      },
      { transaction },
    );

    return {
      id: serviceFlow.id,
      organizationId: serviceFlow.organizationId,
      name: serviceFlow.name,
      description: serviceFlow.description,
      isActive: serviceFlow.isActive,
      folderTemplate: serviceFlow.folderTemplate,
      createdAt: serviceFlow.createdAt,
      updatedAt: serviceFlow.updatedAt,
    };
  }
}
