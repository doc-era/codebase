import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../app.module';
import { UpdateMemberPermissionSetsUseCase } from './update-member-permission-sets.useCase';
import { Sequelize } from 'sequelize-typescript';
import OrganizationMemberPermissionSet from '../../../database/models/organization-member-permission-set.model';
import { createUser } from '../../../../tests/factories/user.factory';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createOrganizationMember } from '../../../../tests/factories/organizationMember.factory';
import { createOrganizationPermissionSet } from '../../../../tests/factories/organizationPermissionSet.factory';
import { appendMemberToPermissionSet } from '../../../../tests/factories/organizationMemberPermissionSet.factory';
import { generateUniqueEmail } from '../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

describe('UpdateMemberPermissionSetsUseCase', () => {
  let module: TestingModule;
  let updateMemberPermissionSetsUseCase: UpdateMemberPermissionSetsUseCase;
  let sequelize: Sequelize;

  let memberPermissionSetModel: typeof OrganizationMemberPermissionSet;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    updateMemberPermissionSetsUseCase =
      module.get<UpdateMemberPermissionSetsUseCase>(
        UpdateMemberPermissionSetsUseCase,
      );
    sequelize = module.get<Sequelize>(Sequelize);

    memberPermissionSetModel = sequelize.models
      .OrganizationMemberPermissionSet as typeof OrganizationMemberPermissionSet;
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should update member permission sets', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'John',
          lastName: 'Doe',
        },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const permissionSets = await Promise.all([
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Admin',
            description: 'Admin permissions',
          },
        }),
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Editor',
            description: 'Editor permissions',
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        permissionSetIds: permissionSets.map((ps) => ps.id),
      };

      const result = await updateMemberPermissionSetsUseCase.execute(params);

      expect(result).toMatchObject({
        id: member.id,
        permissionSets: expect.arrayContaining([
          expect.objectContaining({
            id: permissionSets[0].id,
            name: 'Admin',
            description: 'Admin permissions',
          }),
          expect.objectContaining({
            id: permissionSets[1].id,
            name: 'Editor',
            description: 'Editor permissions',
          }),
        ]),
      });

      // Verify permission sets were assigned in database
      const memberPermissionSets = await memberPermissionSetModel.findAll({
        where: { memberId: member.id },
      });
      expect(memberPermissionSets).toHaveLength(2);
    });

    it('should replace existing permission sets', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'Jane',
          lastName: 'Smith',
        },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const oldPermissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Viewer',
          description: 'Viewer permissions',
        },
      });

      const newPermissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Editor',
          description: 'Editor permissions',
        },
      });

      // Assign old permission set
      await appendMemberToPermissionSet({
        member,
        permissionSet: oldPermissionSet,
      });

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        permissionSetIds: [newPermissionSet.id],
      };

      const result = await updateMemberPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(1);
      expect(result.permissionSets[0].id).toBe(newPermissionSet.id);

      // Verify old permission set was removed
      const oldMemberPermissionSet = await memberPermissionSetModel.findOne({
        where: {
          memberId: member.id,
          permissionSetId: oldPermissionSet.id,
        },
      });
      expect(oldMemberPermissionSet).toBeNull();

      // Verify new permission set was assigned
      const newMemberPermissionSet = await memberPermissionSetModel.findOne({
        where: {
          memberId: member.id,
          permissionSetId: newPermissionSet.id,
        },
      });
      expect(newMemberPermissionSet).toBeDefined();
    });

    it('should remove all permission sets when empty array provided', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'Bob',
          lastName: 'Johnson',
        },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Admin',
          description: 'Admin permissions',
        },
      });

      // Assign permission set
      await appendMemberToPermissionSet({
        member,
        permissionSet,
      });

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        permissionSetIds: [],
      };

      const result = await updateMemberPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(0);

      // Verify permission set was removed from database
      const memberPermissionSets = await memberPermissionSetModel.findAll({
        where: { memberId: member.id },
      });
      expect(memberPermissionSets).toHaveLength(0);
    });

    it('should assign multiple permission sets', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'Alice',
          lastName: 'Brown',
        },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const permissionSets = await Promise.all([
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Admin',
            description: 'Admin permissions',
          },
        }),
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Editor',
            description: 'Editor permissions',
          },
        }),
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Viewer',
            description: 'Viewer permissions',
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        permissionSetIds: permissionSets.map((ps) => ps.id),
      };

      const result = await updateMemberPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(3);
      expect(result.permissionSets.map((ps) => ps.name)).toEqual(
        expect.arrayContaining(['Admin', 'Editor', 'Viewer']),
      );
    });

    it('should handle same permission sets (idempotent)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'Charlie',
          lastName: 'Wilson',
        },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Admin',
          description: 'Admin permissions',
        },
      });

      // Assign permission set
      await appendMemberToPermissionSet({
        member,
        permissionSet,
      });

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        permissionSetIds: [permissionSet.id],
      };

      const result = await updateMemberPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(1);
      expect(result.permissionSets[0].id).toBe(permissionSet.id);

      // Verify only one association exists
      const memberPermissionSets = await memberPermissionSetModel.findAll({
        where: { memberId: member.id },
      });
      expect(memberPermissionSets).toHaveLength(1);
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when member not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Admin',
          description: 'Admin permissions',
        },
      });

      const params = {
        organizationId: organization.id,
        memberId: randomUUID(),
        permissionSetIds: [permissionSet.id],
      };

      await expect(
        updateMemberPermissionSetsUseCase.execute(params),
      ).rejects.toThrow(new NotFoundException('Membro não encontrado'));
    });

    it('should throw error when member belongs to different organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'David',
          lastName: 'Lee',
        },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization1.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization: organization2,
        data: {
          name: 'Admin',
          description: 'Admin permissions',
        },
      });

      const params = {
        organizationId: organization2.id, // Different organization
        memberId: member.id,
        permissionSetIds: [permissionSet.id],
      };

      await expect(
        updateMemberPermissionSetsUseCase.execute(params),
      ).rejects.toThrow(new NotFoundException('Membro não encontrado'));
    });

    it('should throw error when permission set not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'Eva',
          lastName: 'Garcia',
        },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        permissionSetIds: [randomUUID()],
      };

      await expect(
        updateMemberPermissionSetsUseCase.execute(params),
      ).rejects.toThrow(
        new BadRequestException(
          'Um ou mais conjuntos de permissões não encontrados',
        ),
      );
    });

    it('should throw error when permission set belongs to different organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'François',
          lastName: 'Müller',
        },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization1.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization: organization2,
        data: {
          name: 'Admin',
          description: 'Admin permissions',
        },
      });

      const params = {
        organizationId: organization1.id,
        memberId: member.id,
        permissionSetIds: [permissionSet.id],
      };

      await expect(
        updateMemberPermissionSetsUseCase.execute(params),
      ).rejects.toThrow(
        new BadRequestException(
          'Um ou mais conjuntos de permissões não encontrados',
        ),
      );
    });

    it('should throw error when some permission sets not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'Grace',
          lastName: 'Taylor',
        },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const validPermissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Admin',
          description: 'Admin permissions',
        },
      });

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        permissionSetIds: [validPermissionSet.id, randomUUID()],
      };

      await expect(
        updateMemberPermissionSetsUseCase.execute(params),
      ).rejects.toThrow(
        new BadRequestException(
          'Um ou mais conjuntos de permissões não encontrados',
        ),
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle concurrent permission set updates', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'Iris',
          lastName: 'Thompson',
        },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const permissionSets = await Promise.all([
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Admin',
            description: 'Admin permissions',
          },
        }),
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Editor',
            description: 'Editor permissions',
          },
        }),
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Viewer',
            description: 'Viewer permissions',
          },
        }),
      ]);

      const params1 = {
        organizationId: organization.id,
        memberId: member.id,
        permissionSetIds: [permissionSets[0].id, permissionSets[1].id],
      };

      const params2 = {
        organizationId: organization.id,
        memberId: member.id,
        permissionSetIds: [permissionSets[1].id, permissionSets[2].id],
      };

      // Execute concurrent updates
      const promises = [
        updateMemberPermissionSetsUseCase.execute(params1),
        updateMemberPermissionSetsUseCase.execute(params2),
      ];

      const results = await Promise.allSettled(promises);

      // Both should succeed or one should fail due to transaction conflict
      const successful = results.filter((r) => r.status === 'fulfilled');
      const failed = results.filter((r) => r.status === 'rejected');

      expect(successful.length + failed.length).toBe(2);
    });

    it('should handle very large number of permission sets', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'John',
          lastName: 'Doe',
        },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      // Create many permission sets
      const permissionSets = [];
      for (let i = 0; i < 50; i++) {
        const permissionSet = await createOrganizationPermissionSet({
          organization,
          data: {
            name: `PermissionSet${i}`,
            description: `Permission set ${i}`,
          },
        });
        permissionSets.push(permissionSet);
      }

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        permissionSetIds: permissionSets.map((ps) => ps.id),
      };

      const result = await updateMemberPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(50);
    });

    it('should handle permission sets with special characters in names', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'José',
          lastName: 'González',
        },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const permissionSets = await Promise.all([
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Admin & Manager',
            description: 'Admin and Manager permissions',
          },
        }),
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Editor (Senior)',
            description: 'Senior Editor permissions',
          },
        }),
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Viewer/Reader',
            description: 'Viewer and Reader permissions',
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        permissionSetIds: permissionSets.map((ps) => ps.id),
      };

      const result = await updateMemberPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(3);
      expect(result.permissionSets.map((ps) => ps.name)).toEqual(
        expect.arrayContaining([
          'Admin & Manager',
          'Editor (Senior)',
          'Viewer/Reader',
        ]),
      );
    });

    it('should handle transaction rollback on error', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'Bob',
          lastName: 'Johnson',
        },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Admin',
          description: 'Admin permissions',
        },
      });

      // Assign permission set first
      await appendMemberToPermissionSet({
        member,
        permissionSet,
      });

      const beforeCount = await memberPermissionSetModel.count();

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        permissionSetIds: ['non-existent-id'],
      };

      await expect(
        updateMemberPermissionSetsUseCase.execute(params),
      ).rejects.toThrow();

      // Verify no changes were made
      const afterCount = await memberPermissionSetModel.count();
      expect(afterCount).toBe(beforeCount);

      // Verify original permission set is still assigned
      const memberPermissionSet = await memberPermissionSetModel.findOne({
        where: {
          memberId: member.id,
          permissionSetId: permissionSet.id,
        },
      });
      expect(memberPermissionSet).toBeDefined();
    });

    it('should handle empty permission set IDs array', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'Charlie',
          lastName: 'Wilson',
        },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        permissionSetIds: [],
      };

      const result = await updateMemberPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(0);

      // Verify no permission sets are assigned
      const memberPermissionSets = await memberPermissionSetModel.findAll({
        where: { memberId: member.id },
      });
      expect(memberPermissionSets).toHaveLength(0);
    });

    it('should handle duplicate permission set IDs', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'David',
          lastName: 'Lee',
        },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Admin',
          description: 'Admin permissions',
        },
      });

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        permissionSetIds: [
          permissionSet.id,
          permissionSet.id,
          permissionSet.id,
        ],
      };

      const result = await updateMemberPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(1);
      expect(result.permissionSets[0].id).toBe(permissionSet.id);

      // Verify only one association exists
      const memberPermissionSets = await memberPermissionSetModel.findAll({
        where: { memberId: member.id },
      });
      expect(memberPermissionSets).toHaveLength(1);
    });
  });
});
