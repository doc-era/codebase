import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import Organization from '../../../database/models/organization.model';

type Params = {
  organizationId: string;
  name: string;
};

type Response = {
  id: string;
  name: string;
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

    const { organizationId, name } = params;

    // Find organization
    const organization = await this.organizationModel.findOne({
      where: { id: organizationId },
      transaction,
    });

    if (!organization) {
      throw new NotFoundException('Organização não encontrada');
    }

    // Update name
    organization.name = name;
    await organization.save({ transaction });

    return {
      id: organization.id,
      name: organization.name,
    };
  }
}
