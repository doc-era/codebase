import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { Transaction } from 'sequelize';

interface Params {
  userId: string;
  organizationId: string;
}

type Response = string;

@Injectable()
export class GetCurrentMemberUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { userId, organizationId } = params;

    const member = await this.memberModel.findOne({
      where: {
        userId,
        organizationId,
        isActive: true,
      },
      transaction,
    });

    if (!member) {
      throw new NotFoundException(
        'Membro não encontrado ou inativo na organização',
      );
    }

    return member.id;
  }
}
