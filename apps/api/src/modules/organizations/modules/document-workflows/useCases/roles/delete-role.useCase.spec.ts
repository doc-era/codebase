import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { DeleteRoleUseCase } from './delete-role.useCase';
import { Sequelize } from 'sequelize-typescript';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createOrganizationRole } from '../../../../../../../tests/factories/organization-role.factory';
import { createApprovalPolicy } from '../../../../../../../tests/factories/approval-policy.factory';
import { createApprovalPolicyStep } from '../../../../../../../tests/factories/approval-policy-step.factory';
import OrganizationRole from '../../../../../../database/models/organization-role.model';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { randomUUID } from 'node:crypto';

describe('DeleteRoleUseCase', () => {
  let module: TestingModule;
  let useCase: DeleteRoleUseCase;
  let sequelize: Sequelize;
  let roleModel: typeof OrganizationRole;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [DeleteRoleUseCase],
    }).compile();

    useCase = module.get<DeleteRoleUseCase>(DeleteRoleUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    roleModel = sequelize.models.OrganizationRole as typeof OrganizationRole;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should soft delete a custom role', async () => {
      const organization = await createOrganization();
      const role = await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Custom Role',
          isSystemRole: false,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        roleId: role.id,
        locale: 'en',
      });

      expect(result.success).toBe(true);
      expect(result.message).toBe('Role deleted successfully.');

      const updatedRole = await roleModel.findByPk(role.id);
      expect(updatedRole?.isActive).toBe(false);
    });
  });

  describe('Failure Cases', () => {
    it('should throw NotFoundException when role does not exist', async () => {
      const organization = await createOrganization();

      await expect(
        useCase.execute({
          organizationId: organization.id,
          roleId: randomUUID(),
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.workflows.roleNotFound',
      });
    });

    it('should throw BadRequestException when role is used in policy', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      const role = await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Custom Role',
          isSystemRole: false,
        },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          createdByMemberId: member.id,
        },
      });

      await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 1,
          approverRoleIds: [role.id],
        },
      });

      await expect(
        useCase.execute({
          organizationId: organization.id,
          roleId: role.id,
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.workflows.roleInUse',
      });
    });
  });
});
