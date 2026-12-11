import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Op, Transaction, UniqueConstraintError } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import Organization from '../../../database/models/organization.model';
import { isValidSlug } from '../../../shared/utils/slug';

type Params = {
  organizationId: string;
  slug: string;
};

type Response = {
  slug: string;
};

@Injectable()
export class UpdateOrganizationSlugUseCase
  implements IUseCase<Params, Response>
{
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
      try {
        return await this.sequelize.transaction(async (transaction) =>
          this.execute(params, transaction),
        );
      } catch (error) {
        // Lost a race against another organization taking the same slug.
        if (error instanceof UniqueConstraintError) {
          throw new AppException(
            HttpStatus.CONFLICT,
            'errors.organizations.slugTaken',
          );
        }
        throw error;
      }
    }

    const { organizationId, slug } = params;

    if (!isValidSlug(slug)) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.organizations.slugInvalid',
      );
    }

    const organization = await this.organizationModel.findOne({
      where: { id: organizationId },
      transaction,
    });

    if (!organization) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.organizations.organizationNotFound',
      );
    }

    if (organization.slug === slug) {
      return { slug };
    }

    const taken = await this.organizationModel.findOne({
      where: { slug, id: { [Op.ne]: organizationId } },
      attributes: ['id'],
      paranoid: false,
      transaction,
    });

    if (taken) {
      throw new AppException(
        HttpStatus.CONFLICT,
        'errors.organizations.slugTaken',
      );
    }

    await organization.update({ slug }, { transaction });

    return { slug };
  }
}
