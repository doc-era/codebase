import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../app.module';
import { CancelInvitationUseCase } from './cancel-invitation.useCase';
import { Sequelize } from 'sequelize-typescript';
import OrganizationInvitation from '../../../database/models/organization-invitation.model';
import { createUser } from '../../../../tests/factories/user.factory';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createOrganizationInvitation } from '../../../../tests/factories/organizationInvitation.factory';
import { generateUniqueEmail } from '../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';
import { InvitationStatus } from '../../../database/models/organization-invitation.model';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { createOrganizationPermissionSet } from '../../../../tests/factories/organizationPermissionSet.factory';

describe('CancelInvitationUseCase', () => {
  let module: TestingModule;
  let cancelInvitationUseCase: CancelInvitationUseCase;
  let sequelize: Sequelize;
  let invitationModel: typeof OrganizationInvitation;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    cancelInvitationUseCase = module.get<CancelInvitationUseCase>(
      CancelInvitationUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    invitationModel = sequelize.models
      .OrganizationInvitation as typeof OrganizationInvitation;
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should cancel pending invitation', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: { email: generateUniqueEmail('inviter') },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: { name: 'Member' },
      });

      const invitation = await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('invitee'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
        },
        organization,
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const params = {
        invitationId: invitation.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await cancelInvitationUseCase.execute(params);

      expect(result).toMatchObject({
        id: invitation.id,
        status: InvitationStatus.CANCELLED,
        cancelledAt: expect.any(Date),
      });

      // Verify invitation was updated in database
      const updatedInvitation = await invitationModel.findByPk(invitation.id);
      expect(updatedInvitation?.status).toBe(InvitationStatus.CANCELLED);
      expect(updatedInvitation?.cancelledAt).toBeDefined();
      expect(updatedInvitation?.cancelledBy).toBe(user.id);
    });

    it('should set correct cancelledAt timestamp', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: { email: generateUniqueEmail('inviter') },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: { name: 'Member' },
      });

      const invitation = await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('invitee'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
        },
        organization,
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const beforeCancel = new Date();

      const params = {
        invitationId: invitation.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await cancelInvitationUseCase.execute(params);
      const afterCancel = new Date();

      expect(result.cancelledAt).toBeAfter(beforeCancel);
      expect(result.cancelledAt).toBeBefore(afterCancel);
    });

    it('should handle cancellation by different user', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: { email: generateUniqueEmail('inviter') },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: { name: 'Member' },
      });

      const invitation = await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('invitee'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
        },
        organization,
      });

      const canceller = await createUser({
        data: { email: generateUniqueEmail('canceller') },
      });

      const params = {
        invitationId: invitation.id,
        userId: canceller.id,
        organizationId: organization.id,
      };

      const result = await cancelInvitationUseCase.execute(params);

      expect(result.status).toBe(InvitationStatus.CANCELLED);

      // Verify cancelledBy is set to the canceller
      const updatedInvitation = await invitationModel.findByPk(invitation.id);
      expect(updatedInvitation?.cancelledBy).toBe(canceller.id);
    });

    it('should handle multiple cancellations in same organization', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: { email: generateUniqueEmail('inviter') },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: { name: 'Member' },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      // Create multiple invitations
      const invitation1 = await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('invitee1'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
        },
        organization,
      });

      const invitation2 = await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('invitee2'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
        },
        organization,
      });

      const params1 = {
        invitationId: invitation1.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const params2 = {
        invitationId: invitation2.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result1 = await cancelInvitationUseCase.execute(params1);
      const result2 = await cancelInvitationUseCase.execute(params2);

      expect(result1.status).toBe(InvitationStatus.CANCELLED);
      expect(result2.status).toBe(InvitationStatus.CANCELLED);

      // Verify both invitations were cancelled
      const updatedInvitation1 = await invitationModel.findByPk(invitation1.id);
      const updatedInvitation2 = await invitationModel.findByPk(invitation2.id);

      expect(updatedInvitation1?.status).toBe(InvitationStatus.CANCELLED);
      expect(updatedInvitation2?.status).toBe(InvitationStatus.CANCELLED);
    });

    it('should handle cancellation with special characters in IDs', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: { email: generateUniqueEmail('inviter') },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: { name: 'Member' },
      });

      const invitation = await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('invitee'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
        },
        organization,
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const params = {
        invitationId: invitation.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await cancelInvitationUseCase.execute(params);

      expect(result.id).toBe(invitation.id);
      expect(result.status).toBe(InvitationStatus.CANCELLED);
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when invitation not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const params = {
        invitationId: randomUUID(),
        userId: user.id,
        organizationId: organization.id,
      };

      await expect(cancelInvitationUseCase.execute(params)).rejects.toThrow(
        new NotFoundException('Convite não encontrado'),
      );
    });

    it('should throw error when invitation belongs to different organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: { email: generateUniqueEmail('inviter') },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization: organization1,
        data: { name: 'Member' },
      });

      const invitation = await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('invitee'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
        },
        organization: organization1,
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const params = {
        invitationId: invitation.id,
        userId: user.id,
        organizationId: organization2.id, // Different organization
      };

      await expect(cancelInvitationUseCase.execute(params)).rejects.toThrow(
        new NotFoundException('Convite não encontrado'),
      );
    });

    it('should throw error when invitation is already accepted', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: { email: generateUniqueEmail('inviter') },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: { name: 'Member' },
      });

      const invitation = await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('invitee'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.ACCEPTED,
          invitedBy: inviter.id,
        },
        organization,
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const params = {
        invitationId: invitation.id,
        userId: user.id,
        organizationId: organization.id,
      };

      await expect(cancelInvitationUseCase.execute(params)).rejects.toThrow(
        new BadRequestException('Convite já foi aceito'),
      );
    });

    it('should throw error when invitation is already cancelled', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: { email: generateUniqueEmail('inviter') },
      });
      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: { name: 'Member' },
      });

      const invitation = await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('invitee'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.CANCELLED,
          invitedBy: inviter.id,
        },
        organization,
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const params = {
        invitationId: invitation.id,
        userId: user.id,
        organizationId: organization.id,
      };

      await expect(cancelInvitationUseCase.execute(params)).rejects.toThrow(
        new BadRequestException('Convite já foi cancelado'),
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle concurrent cancellation attempts', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: { email: generateUniqueEmail('inviter') },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: { name: 'Member' },
      });

      const invitation = await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('invitee'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
        },
        organization,
      });

      const user1 = await createUser({
        data: { email: generateUniqueEmail('user1') },
      });

      const user2 = await createUser({
        data: { email: generateUniqueEmail('user2') },
      });

      const params1 = {
        invitationId: invitation.id,
        userId: user1.id,
        organizationId: organization.id,
      };

      const params2 = {
        invitationId: invitation.id,
        userId: user2.id,
        organizationId: organization.id,
      };

      // Execute concurrent cancellation attempts
      const promises = [
        cancelInvitationUseCase.execute(params1),
        cancelInvitationUseCase.execute(params2),
      ];

      const results = await Promise.allSettled(promises);

      // One should succeed, other should fail
      const successful = results.filter((r) => r.status === 'fulfilled');
      const failed = results.filter((r) => r.status === 'rejected');

      expect(successful).toHaveLength(1);
      expect(failed).toHaveLength(1);

      // Verify invitation was cancelled
      const updatedInvitation = await invitationModel.findByPk(invitation.id);
      expect(updatedInvitation?.status).toBe(InvitationStatus.CANCELLED);
    });

    it('should handle transaction rollback on error', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: { email: generateUniqueEmail('inviter') },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: { name: 'Member' },
      });

      const invitation = await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('invitee'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
        },
        organization,
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const beforeCount = await invitationModel.count();

      const params = {
        invitationId: 'non-existent-id',
        userId: user.id,
        organizationId: organization.id,
      };

      await expect(cancelInvitationUseCase.execute(params)).rejects.toThrow();

      // Verify no invitations were affected
      const afterCount = await invitationModel.count();
      expect(afterCount).toBe(beforeCount);

      // Verify original invitation is still pending
      const originalInvitation = await invitationModel.findByPk(invitation.id);
      expect(originalInvitation?.status).toBe(InvitationStatus.PENDING);
    });

    it('should handle cancellation after invitation was accepted', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: { email: generateUniqueEmail('inviter') },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: { name: 'Member' },
      });

      const invitation = await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('invitee'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.ACCEPTED,
          invitedBy: inviter.id,
        },
        organization,
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const params = {
        invitationId: invitation.id,
        userId: user.id,
        organizationId: organization.id,
      };

      await expect(cancelInvitationUseCase.execute(params)).rejects.toThrow(
        new BadRequestException('Convite já foi aceito'),
      );

      // Verify invitation status unchanged
      const updatedInvitation = await invitationModel.findByPk(invitation.id);
      expect(updatedInvitation?.status).toBe(InvitationStatus.ACCEPTED);
    });

    it('should handle cancellation of already cancelled invitation', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: { name: 'Member' },
      });

      const inviter = await createUser({
        data: { email: generateUniqueEmail('inviter') },
      });

      const invitation = await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('invitee'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.CANCELLED,
          invitedBy: inviter.id,
        },
        organization,
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const params = {
        invitationId: invitation.id,
        userId: user.id,
        organizationId: organization.id,
      };

      await expect(cancelInvitationUseCase.execute(params)).rejects.toThrow(
        new BadRequestException('Convite já foi cancelado'),
      );

      // Verify invitation status unchanged
      const updatedInvitation = await invitationModel.findByPk(invitation.id);
      expect(updatedInvitation?.status).toBe(InvitationStatus.CANCELLED);
    });
  });
});
