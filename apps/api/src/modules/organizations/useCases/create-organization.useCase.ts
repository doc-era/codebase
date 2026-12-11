import type { Locale } from '@doc-era/i18n';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { generateUniqueSlug } from '../../../shared/utils/slug';
import Organization from '../../../database/models/organization.model';
import OrganizationMember from '../../../database/models/organization-member.model';
import OrganizationMemberPermissionSet from '../../../database/models/organization-member-permission-set.model';
import { InitializeOrganizationPermissionSetsUseCase } from './initialize-organization-permission-sets.useCase';
import { InitializeOrganizationDepartmentsUseCase } from '../modules/departments/useCases/initialize-organization-departments.useCase';
import { CreateSubscriptionUseCase } from '../modules/subscriptions/useCases/create-subscription.useCase';

type Params = {
  /** The user who becomes the organization's Owner. */
  userId: string;
  name: string;
  /** Language of org-wide content (customer/signer emails, portal). */
  language?: Locale;
};

type Response = {
  id: string;
  name: string;
  slug: string;
};

/**
 * Creates a ready-to-use organization: default permission sets and
 * departments, a trial subscription, and the user as its Owner.
 */
@Injectable()
export class CreateOrganizationUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
    @InjectModel(OrganizationMemberPermissionSet)
    private readonly organizationMemberPermissionSetModel: typeof OrganizationMemberPermissionSet,
    private readonly sequelize: Sequelize,
    private readonly initializeOrgPermissionSetsUseCase: InitializeOrganizationPermissionSetsUseCase,
    private readonly initializeOrgDepartmentsUseCase: InitializeOrganizationDepartmentsUseCase,
    private readonly createSubscriptionUseCase: CreateSubscriptionUseCase,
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

    const organization = await this.organizationModel.create(
      {
        name,
        slug: await generateUniqueSlug(name, async (candidate) =>
          Boolean(
            await this.organizationModel.findOne({
              where: { slug: candidate },
              attributes: ['id'],
              paranoid: false,
              transaction,
            }),
          ),
        ),
        isActive: true,
        metadata: {},
        ...(language && { defaultLanguage: language }),
      },
      { transaction },
    );

    // Owner, Admin and Member permission sets
    const { ownerSetId } =
      await this.initializeOrgPermissionSetsUseCase.execute(
        { organizationId: organization.id },
        transaction,
      );

    await this.initializeOrgDepartmentsUseCase.execute(
      { organizationId: organization.id },
      transaction,
    );

    // Trial subscription
    await this.createSubscriptionUseCase.execute(organization.id, transaction);

    const member = await this.organizationMemberModel.create(
      {
        organizationId: organization.id,
        userId,
        isActive: true,
        joinedAt: new Date(),
      },
      { transaction },
    );

    await this.organizationMemberPermissionSetModel.create(
      { memberId: member.id, permissionSetId: ownerSetId },
      { transaction },
    );

    return {
      id: organization.id,
      name: organization.name,
      slug: organization.slug,
    };
  }
}
