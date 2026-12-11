import type { Locale } from '@doc-era/i18n';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import OrganizationMember from '../../../database/models/organization-member.model';
import Organization from '../../../database/models/organization.model';
import OrganizationPermissionSet from '../../../database/models/organization-permission-set.model';
import OrganizationPermission from '../../../database/models/organization-permission.model';

type Params = {
  userId: string;
};

type Response = Array<{
  id: string;
  name: string;
  slug: string;
  legalName: string | null;
  document: string | null;
  defaultLanguage: Locale;
  timezone: string;
  joinedAt: string;
  permissionSets: Array<{
    id: string;
    name: string;
    systemKey: string | null;
    permissions: string[];
  }>;
}>;

@Injectable()
export class ListUserOrganizationsUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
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

    const { userId } = params;

    // Fetch user's organizations with permission sets and permissions
    const members = await this.organizationMemberModel.findAll({
      where: { userId, isActive: true },
      include: [
        {
          model: Organization,
          where: { isActive: true },
          required: true,
        },
        {
          model: OrganizationPermissionSet,
          through: { attributes: [] },
          where: { isActive: true },
          required: false,
          include: [
            {
              model: OrganizationPermission,
              through: { attributes: [] },
              required: false,
            },
          ],
        },
      ],
      order: [['joined_at', 'ASC']],
      transaction,
    });

    // Map organizations with their permission sets
    const organizations = members.map((member) => ({
      id: member.organization.id,
      name: member.organization.name,
      slug: member.organization.slug,
      legalName: member.organization.legalName || null,
      document: member.organization.document || null,
      defaultLanguage: member.organization.defaultLanguage,
      timezone: member.organization.timezone,
      joinedAt: member.joinedAt.toISOString(),
      permissionSets: member.permissionSets.map((set) => ({
        id: set.id,
        name: set.name,
        systemKey: set.systemKey ?? null,
        permissions: set.permissions.map((p) => p.name),
      })),
    }));

    return organizations;
  }
}
