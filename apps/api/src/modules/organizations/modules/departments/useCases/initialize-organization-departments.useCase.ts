import { defaultLocale, isLocale, type MessageKey } from '@doc-era/i18n';
import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import OrganizationDepartment from '../../../../../database/models/organization-department.model';
import { Sequelize } from 'sequelize-typescript';
import Organization from '../../../../../database/models/organization.model';

const DEFAULT_DEPARTMENT_KEYS: MessageKey[] = [
  'auth.defaults.departments.hr',
  'auth.defaults.departments.finance',
  'auth.defaults.departments.accounting',
  'auth.defaults.departments.directors',
];

type Params = {
  organizationId: string;
};

type Response = {
  departmentIds: string[];
};

@Injectable()
export class InitializeOrganizationDepartmentsUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    @InjectModel(OrganizationDepartment)
    private readonly organizationDepartmentModel: typeof OrganizationDepartment,
    private readonly sequelize: Sequelize,
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    private readonly i18n: I18nService,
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

    const { organizationId } = params;

    const organization = await this.organizationModel.findByPk(organizationId, {
      transaction,
    });
    if (!organization) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.organizations.organizationNotFound',
      );
    }

    // Seeded in the organization's language; plain user data afterwards.
    const locale = isLocale(organization.defaultLanguage)
      ? organization.defaultLanguage
      : defaultLocale;
    const defaultDepartments = DEFAULT_DEPARTMENT_KEYS.map((key) => ({
      name: this.i18n.t(locale, key),
      description: null,
    }));

    const createdDepartments =
      await this.organizationDepartmentModel.bulkCreate(
        defaultDepartments.map((dept) => ({
          organizationId,
          name: dept.name,
          description: dept.description,
        })),
        { transaction },
      );

    return {
      departmentIds: createdDepartments.map((dept) => dept.id),
    };
  }
}
