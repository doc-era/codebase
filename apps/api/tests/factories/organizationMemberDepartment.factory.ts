import OrganizationMemberDepartment from '../../src/database/models/organization-member-department.model';
import { Transaction } from 'sequelize';

type AppendMemberToDepartmentParams = {
  memberId: string;
  departmentId: string;
  transaction?: Transaction;
};

export async function appendMemberToDepartment(
  params: AppendMemberToDepartmentParams,
) {
  return OrganizationMemberDepartment.create(
    {
      organizationMemberId: params.memberId,
      departmentId: params.departmentId,
    },
    { transaction: params.transaction },
  );
}
