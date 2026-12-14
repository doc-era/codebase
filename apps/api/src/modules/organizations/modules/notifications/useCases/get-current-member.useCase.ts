import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';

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
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.notifications.memberNotFound',
      );
    }

    return member.id;
  }
}
