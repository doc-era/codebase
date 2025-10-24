import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';
import { Sequelize } from 'sequelize-typescript';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';

describe('GetCurrentMemberUseCase', () => {
  let module: TestingModule;
  let getCurrentMemberUseCase: GetCurrentMemberUseCase;
  let sequelize: Sequelize;
  let memberModel: typeof OrganizationMember;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    getCurrentMemberUseCase = module.get<GetCurrentMemberUseCase>(
      GetCurrentMemberUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    memberModel = sequelize.models
      .OrganizationMember as typeof OrganizationMember;
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should get member ID for active user', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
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
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await getCurrentMemberUseCase.execute(params);

      expect(result).toBe(member.id);
      expect(typeof result).toBe('string');
    });

    it('should get member ID with transaction', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          userId: user.id,
          organizationId: organization.id,
        };

        const result = await getCurrentMemberUseCase.execute(
          params,
          transaction,
        );

        expect(result).toBe(member.id);
        expect(typeof result).toBe('string');

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });

    it('should get member ID for user with emoji in name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'John 🚀',
          lastName: 'Doe 🎉',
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
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await getCurrentMemberUseCase.execute(params);

      expect(result).toBe(member.id);
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when user not a member', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const params = {
        userId: user.id,
        organizationId: organization.id,
      };

      await expect(getCurrentMemberUseCase.execute(params)).rejects.toThrow(
        'Membro não encontrado ou inativo na organização',
      );
    });

    it('should throw error when user is inactive member', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: false, // Inactive member
          joinedAt: new Date(),
        },
      });

      const params = {
        userId: user.id,
        organizationId: organization.id,
      };

      await expect(getCurrentMemberUseCase.execute(params)).rejects.toThrow(
        'Membro não encontrado ou inativo na organização',
      );
    });

    it('should throw error when organization not found', async () => {
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const params = {
        userId: user.id,
        organizationId: randomUUID(),
      };

      await expect(getCurrentMemberUseCase.execute(params)).rejects.toThrow(
        'Membro não encontrado ou inativo na organização',
      );
    });

    it('should throw error when user not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        userId: randomUUID(),
        organizationId: organization.id,
      };

      await expect(getCurrentMemberUseCase.execute(params)).rejects.toThrow(
        'Membro não encontrado ou inativo na organização',
      );
    });

    it('should throw error when user is member of different organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization1.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const params = {
        userId: user.id,
        organizationId: organization2.id, // Different organization
      };

      await expect(getCurrentMemberUseCase.execute(params)).rejects.toThrow(
        'Membro não encontrado ou inativo na organização',
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle concurrent access', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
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
        userId: user.id,
        organizationId: organization.id,
      };

      // Access member concurrently
      const promises = Array.from({ length: 5 }, () =>
        getCurrentMemberUseCase.execute(params),
      );

      const results = await Promise.all(promises);

      expect(results).toHaveLength(5);
      expect(results.every((r) => r === member.id)).toBe(true);
    });

    it('should handle transaction support', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          userId: user.id,
          organizationId: organization.id,
        };

        const result = await getCurrentMemberUseCase.execute(
          params,
          transaction,
        );

        expect(result).toBe(member.id);

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });

    it('should handle transaction rollback', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          userId: user.id,
          organizationId: organization.id,
        };

        const result = await getCurrentMemberUseCase.execute(
          params,
          transaction,
        );

        expect(result).toBe(member.id);

        // Rollback transaction
        await transaction.rollback();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }

      // Verify member still exists (rollback doesn't affect reads)
      const memberExists = await memberModel.findByPk(member.id);
      expect(memberExists).toBeDefined();
    });

    it('should handle user with multiple organizations', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member1 = await createOrganizationMember({
        data: {
          organizationId: organization1.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const member2 = await createOrganizationMember({
        data: {
          organizationId: organization2.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      // Get member for organization1
      const params1 = {
        userId: user.id,
        organizationId: organization1.id,
      };

      const result1 = await getCurrentMemberUseCase.execute(params1);
      expect(result1).toBe(member1.id);

      // Get member for organization2
      const params2 = {
        userId: user.id,
        organizationId: organization2.id,
      };

      const result2 = await getCurrentMemberUseCase.execute(params2);
      expect(result2).toBe(member2.id);
    });

    it('should handle user with inactive membership in one organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member1 = await createOrganizationMember({
        data: {
          organizationId: organization1.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization2.id,
          userId: user.id,
          isActive: false, // Inactive
          joinedAt: new Date(),
        },
      });

      // Should work for organization1
      const params1 = {
        userId: user.id,
        organizationId: organization1.id,
      };

      const result1 = await getCurrentMemberUseCase.execute(params1);
      expect(result1).toBe(member1.id);

      // Should fail for organization2
      const params2 = {
        userId: user.id,
        organizationId: organization2.id,
      };

      await expect(getCurrentMemberUseCase.execute(params2)).rejects.toThrow(
        'Membro não encontrado ou inativo na organização',
      );
    });
  });
});
