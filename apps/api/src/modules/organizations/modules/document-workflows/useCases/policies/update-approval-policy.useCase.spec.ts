import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { UpdateApprovalPolicyUseCase } from './update-approval-policy.useCase';
import { Sequelize } from 'sequelize-typescript';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createApprovalPolicy } from '../../../../../../../tests/factories/approval-policy.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import ApprovalPolicy from '../../../../../../database/models/approval-policy.model';
import { randomUUID } from 'node:crypto';
import { ApprovalPolicyTriggerType } from '../../../../../../database/models/approval-policy.model';

describe('UpdateApprovalPolicyUseCase', () => {
  let module: TestingModule;
  let useCase: UpdateApprovalPolicyUseCase;
  let sequelize: Sequelize;
  let policyModel: typeof ApprovalPolicy;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    useCase = module.get<UpdateApprovalPolicyUseCase>(
      UpdateApprovalPolicyUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    policyModel = sequelize.models.ApprovalPolicy as typeof ApprovalPolicy;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should update policy name', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Old Name',
          createdByMemberId: member.id,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        policyId: policy.id,
        name: 'New Name',
      });

      expect(result.name).toBe('New Name');

      const updatedPolicy = await policyModel.findByPk(policy.id);
      expect(updatedPolicy?.name).toBe('New Name');
    });

    it('should update policy description', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Test Policy',
          description: 'Old Description',
          createdByMemberId: member.id,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        policyId: policy.id,
        description: 'New Description',
      });

      expect(result.description).toBe('New Description');
    });

    it('should update policy isActive status', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Test Policy',
          isActive: true,
          createdByMemberId: member.id,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        policyId: policy.id,
        isActive: false,
      });

      expect(result.isActive).toBe(false);
    });

    it('should update trigger type', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Test Policy',
          triggerType: ApprovalPolicyTriggerType.MANUAL,
          createdByMemberId: member.id,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        policyId: policy.id,
        triggerType: ApprovalPolicyTriggerType.AUTO_ON_UPLOAD,
      });

      expect(result.triggerType).toBe(ApprovalPolicyTriggerType.AUTO_ON_UPLOAD);
    });

    it('should update document types', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Test Policy',
          documentTypes: null,
          createdByMemberId: member.id,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        policyId: policy.id,
        documentTypes: ['contract', 'invoice'],
      });

      expect(result.documentTypes).toEqual(['contract', 'invoice']);
    });

    it('should update multiple fields at once', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Old Name',
          description: 'Old Description',
          isActive: true,
          createdByMemberId: member.id,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        policyId: policy.id,
        name: 'New Name',
        description: 'New Description',
        isActive: false,
      });

      expect(result.name).toBe('New Name');
      expect(result.description).toBe('New Description');
      expect(result.isActive).toBe(false);
    });

    it('should trim whitespace from fields', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Test Policy',
          createdByMemberId: member.id,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        policyId: policy.id,
        name: '  Updated Name  ',
        description: '  Updated Description  ',
      });

      expect(result.name).toBe('Updated Name');
      expect(result.description).toBe('Updated Description');
    });
  });

  describe('Failure Cases', () => {
    it('should throw NotFoundException when policy does not exist', async () => {
      const organization = await createOrganization();

      await expect(
        useCase.execute({
          organizationId: organization.id,
          policyId: randomUUID(),
          name: 'New Name',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when name is empty string', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Test Policy',
          createdByMemberId: member.id,
        },
      });

      await expect(
        useCase.execute({
          organizationId: organization.id,
          policyId: policy.id,
          name: '',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when name is only whitespace', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Test Policy',
          createdByMemberId: member.id,
        },
      });

      await expect(
        useCase.execute({
          organizationId: organization.id,
          policyId: policy.id,
          name: '   ',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Edge Cases', () => {
    it('should allow updating to same name', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Test Policy',
          createdByMemberId: member.id,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        policyId: policy.id,
        name: 'Test Policy',
        description: 'New Description',
      });

      expect(result.name).toBe('Test Policy');
      expect(result.description).toBe('New Description');
    });

    it('should work with transaction', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Test Policy',
          createdByMemberId: member.id,
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const result = await useCase.execute(
          {
            organizationId: organization.id,
            policyId: policy.id,
            name: 'Updated Name',
          },
          transaction,
        );

        expect(result.name).toBe('Updated Name');
        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });
  });
});
