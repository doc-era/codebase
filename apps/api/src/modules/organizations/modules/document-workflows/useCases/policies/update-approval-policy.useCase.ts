import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import ApprovalPolicy, {
  ApprovalPolicyTriggerType,
} from '../../../../../../database/models/approval-policy.model';
import { DocumentType } from '../../../../../../database/models/document-type.model';

type Params = {
  organizationId: string;
  policyId: string;
  name?: string;
  description?: string;
  isActive?: boolean;
  triggerType?: ApprovalPolicyTriggerType;
  documentTypeIds?: string[];
};

type Response = {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  triggerType: ApprovalPolicyTriggerType;
  documentTypes: Array<{
    id: string;
    name: string;
  }>;
  updatedAt: string;
};

@Injectable()
export class UpdateApprovalPolicyUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(ApprovalPolicy)
    private readonly approvalPolicyModel: typeof ApprovalPolicy,
    @InjectModel(DocumentType)
    private readonly documentTypeModel: typeof DocumentType,
    private readonly sequelize: Sequelize,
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
      policyId,
      name,
      description,
      isActive,
      triggerType,
      documentTypeIds,
    } = params;

    // Find policy
    const policy = await this.approvalPolicyModel.findOne({
      where: {
        id: policyId,
        organizationId,
      },
      transaction,
    });

    if (!policy) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.workflows.policyNotFound',
      );
    }

    // Validate name if provided
    if (name !== undefined && name.trim().length === 0) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.workflows.policyNameEmpty',
      );
    }

    // Validate document types if provided
    if (documentTypeIds !== undefined) {
      if (documentTypeIds.length > 0) {
        const documentTypes = await this.documentTypeModel.findAll({
          where: {
            id: documentTypeIds,
            organizationId,
          },
          transaction,
        });

        if (documentTypes.length !== documentTypeIds.length) {
          throw new AppException(
            HttpStatus.BAD_REQUEST,
            'errors.workflows.documentTypesNotFound',
          );
        }
      }

      // Update document types relationship
      await policy.$set('documentTypesRelation', documentTypeIds, {
        transaction,
      });
    }

    // Update policy metadata (not steps - steps have separate use cases)
    await policy.update(
      {
        ...(name !== undefined && { name: name.trim() }),
        ...(description !== undefined && {
          description: description?.trim() || null,
        }),
        ...(isActive !== undefined && { isActive }),
        ...(triggerType !== undefined && { triggerType }),
      },
      { transaction },
    );

    // Fetch updated document types
    const updatedDocumentTypes = await this.documentTypeModel.findAll({
      include: [
        {
          model: ApprovalPolicy,
          as: 'approvalPolicies',
          where: { id: policy.id },
          attributes: [],
          through: { attributes: [] },
        },
      ],
      transaction,
    });

    return {
      id: policy.id,
      name: policy.name,
      description: policy.description,
      isActive: policy.isActive,
      triggerType: policy.triggerType,
      documentTypes: updatedDocumentTypes.map((dt) => ({
        id: dt.id,
        name: dt.name,
      })),
      updatedAt: policy.updatedAt.toISOString(),
    };
  }
}
