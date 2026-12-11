import type { Locale } from '@doc-era/i18n';
import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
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
  defaultLanguage?: Locale;
  timezone?: string;
};

type Response = {
  id: string;
  name: string;
  legalName?: string | null;
  document?: string | null;
  defaultLanguage: Locale;
  timezone: string;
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

    const {
      organizationId,
      name,
      legalName,
      document,
      defaultLanguage,
      timezone,
    } = params;

    // Find organization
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

    if (defaultLanguage !== undefined) {
      updatePayload.defaultLanguage = defaultLanguage;
    }
    if (timezone !== undefined) updatePayload.timezone = timezone;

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
      defaultLanguage: organization.defaultLanguage,
      timezone: organization.timezone,
    };
  }
}
