import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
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

const SLUG_TAKEN = 'Este endereço já está em uso';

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
          throw new ConflictException(SLUG_TAKEN);
        }
        throw error;
      }
    }

    const { organizationId, slug } = params;

    if (!isValidSlug(slug)) {
      throw new BadRequestException('Endereço inválido');
    }

    const organization = await this.organizationModel.findOne({
      where: { id: organizationId },
      transaction,
    });

    if (!organization) {
      throw new NotFoundException('Organização não encontrada');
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
      throw new ConflictException(SLUG_TAKEN);
    }

    await organization.update({ slug }, { transaction });

    return { slug };
  }
}
