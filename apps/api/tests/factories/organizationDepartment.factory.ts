import OrganizationDepartment from '../../src/database/models/organization-department.model';
import { Transaction } from 'sequelize';

type CreateDepartmentParams = {
  data: {
    name: string;
    description?: string | null;
  };
  organization?: { id: string };
  organizationId?: string;
  transaction?: Transaction;
};

export async function createOrganizationDepartment(
  params: CreateDepartmentParams,
) {
  const orgId = params.organizationId || params.organization?.id;

  return OrganizationDepartment.create(
    {
      organizationId: orgId!,
      name: params.data.name,
      description: params.data.description || null,
    },
    { transaction: params.transaction },
  );
}
