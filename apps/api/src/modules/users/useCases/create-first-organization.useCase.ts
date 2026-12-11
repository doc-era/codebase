import type { Locale } from '@doc-era/i18n';
import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { AppException } from '../../../shared/i18n/app.exception';
import User from '../../../database/models/user.model';
import Organization from '../../../database/models/organization.model';
import OrganizationMember from '../../../database/models/organization-member.model';
import { CreateOrganizationUseCase } from '../../organizations/useCases/create-organization.useCase';

type Params = {
  userId: string;
  name: string;
  language?: Locale;
};

type Response = {
  id: string;
  name: string;
  slug: string;
};

/**
 * Lets a user who isn't in any organization (removed from all of them, or
 * whose organization was deleted) create one, as registering does. Limited to
 * that case: every new organization starts a free trial.
 */
@Injectable()
export class CreateFirstOrganizationUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    @InjectModel(User)
    private readonly userModel: typeof User,
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
    private readonly sequelize: Sequelize,
    private readonly createOrganizationUseCase: CreateOrganizationUseCase,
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

    const { userId, name, language } = params;

    // Lock the user so two concurrent requests can't both pass the check below.
    const user = await this.userModel.findByPk(userId, {
      attributes: ['id'],
      lock: transaction.LOCK.UPDATE,
      transaction,
    });
    if (!user) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.organizations.userNotFound',
      );
    }

    // Same notion of membership as GET /users/me/organizations.
    const membership = await this.organizationMemberModel.findOne({
      attributes: ['id'],
      where: { userId, isActive: true },
      include: [
        {
          model: Organization,
          attributes: [],
          where: { isActive: true },
          required: true,
        },
      ],
      transaction,
    });
    if (membership) {
      throw new AppException(
        HttpStatus.CONFLICT,
        'errors.organizations.alreadyInOrganization',
      );
    }

    return this.createOrganizationUseCase.execute(
      { userId, name: name.trim(), language },
      transaction,
    );
  }
}
