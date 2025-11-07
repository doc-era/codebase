import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import Organization, {
  OrganizationAttributes,
} from '../../../database/models/organization.model';
import { cleanDocument } from '../../../shared/validators/document.validator';

type Params = {
  organizationId: string;
  name: string;
  legalName?: string;
  document?: string;
};

type Response = {
  id: string;
  name: string;
  legalName?: string | null;
  document?: string | null;
};

@Injectable()
export class UpdateOrganizationUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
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

    const { organizationId, name, legalName, document } = params;

    // Find organization
    const organization = await this.organizationModel.findOne({
      where: { id: organizationId },
      transaction,
    });

    if (!organization) {
      throw new NotFoundException('Organização não encontrada');
    }

    let updatePayload: Partial<OrganizationAttributes> = {
      name,
    };

    if (legalName !== undefined) {
      updatePayload.legalName = legalName || null;
    }

    if (document !== undefined) {
      // Clean document (remove formatting) before saving
      updatePayload.document = document ? cleanDocument(document) : null;
    }

    await this.organizationModel.update(updatePayload, {
      where: { id: organizationId },
      transaction,
    });

    // Reload the organization to get updated values
    await organization.reload({ transaction });

    return {
      id: organization.id,
      name: organization.name,
      legalName: organization.legalName,
      document: organization.document,
    };
  }
}
