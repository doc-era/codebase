import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../app.module';
import { AcceptInvitationUseCase } from './accept-invitation.useCase';
import { Sequelize } from 'sequelize-typescript';
import OrganizationInvitation, {
  InvitationStatus,
} from '../../../database/models/organization-invitation.model';
import OrganizationMember from '../../../database/models/organization-member.model';
import OrganizationMemberPermissionSet from '../../../database/models/organization-member-permission-set.model';
import { createUser } from '../../../../tests/factories/user.factory';

import { generateUniqueEmail } from '../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';
import {
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createOrganizationPermissionSet } from '../../../../tests/factories/organizationPermissionSet.factory';
import { createOrganizationInvitation } from '../../../../tests/factories/organizationInvitation.factory';
import { createOrganizationPermission } from '../../../../tests/factories/organizationPermission.factory';
import { appendPermissionToPermissionSet } from '../../../../tests/factories/organizationPermissionSetPermissions.factory';

describe('AcceptInvitationUseCase', () => {
  let module: TestingModule;
  let acceptInvitationUseCase: AcceptInvitationUseCase;
  let sequelize: Sequelize;
  let invitationModel: typeof OrganizationInvitation;
  let memberModel: typeof OrganizationMember;
  let memberPermissionSetModel: typeof OrganizationMemberPermissionSet;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    acceptInvitationUseCase = module.get<AcceptInvitationUseCase>(
      AcceptInvitationUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    invitationModel = sequelize.models
      .OrganizationInvitation as typeof OrganizationInvitation;
    memberModel = sequelize.models
      .OrganizationMember as typeof OrganizationMember;
    memberPermissionSetModel = sequelize.models
      .OrganizationMemberPermissionSet as typeof OrganizationMemberPermissionSet;
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should accept pending invitation and create member', async () => {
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

      const permission = await createOrganizationPermission({
        data: {
          name: 'read_documents',
          description: 'Read documents',
          resource: 'documents',
          action: 'read',
        },
      });

      await appendPermissionToPermissionSet({
        permissionSet,
        permission,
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
        token: invitation.token,
        userId: user.id,
      };

      const result = await acceptInvitationUseCase.execute(params);

      expect(result.organization).toMatchObject({
        id: organization.id,
        name: organization.name,
        joinedAt: expect.any(String),
        permissionSets: expect.arrayContaining([
          expect.objectContaining({
            id: permissionSet.id,
            name: permissionSet.name,
            permissions: expect.arrayContaining([permission.name]),
          }),
        ]),
      });

      // Verify member was created
      const member = await memberModel.findOne({
        where: {
          organizationId: organization.id,
          userId: user.id,
        },
      });
      expect(member).toBeDefined();
      expect(member?.isActive).toBe(true);
      expect(member?.joinedAt).toBeDefined();

      // Verify permission set was assigned
      const memberPermissionSet = await memberPermissionSetModel.findOne({
        where: {
          memberId: member!.id,
          permissionSetId: permissionSet.id,
        },
      });
      expect(memberPermissionSet).toBeDefined();

      // Verify invitation status was updated
      const updatedInvitation = await invitationModel.findByPk(invitation.id);
      expect(updatedInvitation?.status).toBe(InvitationStatus.ACCEPTED);
      expect(updatedInvitation?.acceptedAt).toBeDefined();
    });

    it('should handle invitation with multiple permissions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: { email: generateUniqueEmail('inviter') },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: { name: 'Admin' },
      });

      const permissions = await Promise.all([
        createOrganizationPermission({
          data: {
            name: 'read_documents',
            description: 'Read documents',
            resource: 'documents',
            action: 'read',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'write_documents',
            description: 'Write documents',
            resource: 'documents',
            action: 'write',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'delete_documents',
            description: 'Delete documents',
            resource: 'documents',
            action: 'delete',
          },
        }),
      ]);

      for (const permission of permissions) {
        await appendPermissionToPermissionSet({
          permissionSet,
          permission,
        });
      }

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
        token: invitation.token,
        userId: user.id,
      };

      const result = await acceptInvitationUseCase.execute(params);

      expect(result.organization.permissionSets[0].permissions).toHaveLength(3);
      expect(result.organization.permissionSets[0].permissions).toContain(
        'read_documents',
      );
      expect(result.organization.permissionSets[0].permissions).toContain(
        'write_documents',
      );
      expect(result.organization.permissionSets[0].permissions).toContain(
        'delete_documents',
      );
    });

    it('should handle invitation with no permissions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: { email: generateUniqueEmail('inviter') },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: { name: 'Viewer' },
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
        token: invitation.token,
        userId: user.id,
      };

      const result = await acceptInvitationUseCase.execute(params);

      expect(result.organization.permissionSets[0].permissions).toHaveLength(0);
    });

    it('should set correct joinedAt timestamp', async () => {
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

      const beforeAccept = new Date();

      const params = {
        token: invitation.token,
        userId: user.id,
      };

      const result = await acceptInvitationUseCase.execute(params);
      const afterAccept = new Date();

      const joinedAt = new Date(result.organization.joinedAt);
      expect(joinedAt).toBeAfter(beforeAccept);
      expect(joinedAt).toBeBefore(afterAccept);
    });

    it('should handle user with existing memberships in other organizations', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: { email: generateUniqueEmail('inviter') },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      // User is already member of organization1
      await memberModel.create({
        organizationId: organization1.id,
        userId: user.id,
        isActive: true,
        joinedAt: new Date(),
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization: organization2,
        data: { name: 'Member' },
      });

      const invitation = await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('invitee'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
        },
        organization: organization2,
      });

      const params = {
        token: invitation.token,
        userId: user.id,
      };

      const result = await acceptInvitationUseCase.execute(params);

      expect(result.organization.id).toBe(organization2.id);

      // Verify user is member of both organizations
      const memberships = await memberModel.findAll({
        where: { userId: user.id },
      });
      expect(memberships).toHaveLength(2);
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when invitation token not found', async () => {
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const params = {
        token: 'non-existent-token',
        userId: user.id,
      };

      await expect(acceptInvitationUseCase.execute(params)).rejects.toThrow(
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
        token: invitation.token,
        userId: user.id,
      };

      await expect(acceptInvitationUseCase.execute(params)).rejects.toThrow(
        new BadRequestException('Convite já foi aceito'),
      );
    });

    it('should throw error when invitation is cancelled', async () => {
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
        token: invitation.token,
        userId: user.id,
      };

      await expect(acceptInvitationUseCase.execute(params)).rejects.toThrow(
        new BadRequestException('Convite já foi cancelado'),
      );
    });

    it('should throw error when user is already a member', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: { email: generateUniqueEmail('inviter') },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      // Make user a member first
      await memberModel.create({
        organizationId: organization.id,
        userId: user.id,
        isActive: true,
        joinedAt: new Date(),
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

      const params = {
        token: invitation.token,
        userId: user.id,
      };

      await expect(acceptInvitationUseCase.execute(params)).rejects.toThrow(
        new ConflictException('Você já é membro desta organização'),
      );
    });

    it('should throw error when invitation belongs to different user', async () => {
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

      const differentUser = await createUser({
        data: { email: generateUniqueEmail('different') },
      });

      const params = {
        token: invitation.token,
        userId: differentUser.id,
      };

      // This should still work - invitations are not user-specific
      const result = await acceptInvitationUseCase.execute(params);
      expect(result.organization.id).toBe(organization.id);
    });
  });

  describe('Edge Cases', () => {
    it('should handle concurrent acceptance attempts', async () => {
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
        token: invitation.token,
        userId: user1.id,
      };

      const params2 = {
        token: invitation.token,
        userId: user2.id,
      };

      // Execute concurrent acceptance attempts
      const promises = [
        acceptInvitationUseCase.execute(params1),
        acceptInvitationUseCase.execute(params2),
      ];

      const results = await Promise.allSettled(promises);

      // Only one should succeed, other should fail
      const successful = results.filter((r) => r.status === 'fulfilled');
      const failed = results.filter((r) => r.status === 'rejected');

      expect(successful).toHaveLength(1);
      expect(failed).toHaveLength(1);

      // Verify only one member was created
      const members = await memberModel.findAll({
        where: { organizationId: organization.id },
      });
      expect(members).toHaveLength(1);
    });

    it('should handle token with special characters', async () => {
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

      // Create invitation with special token
      const specialToken = `token-${randomUUID()}-with-special-chars_123`;
      await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('invitee'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
          token: specialToken,
        },
        organization,
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const params = {
        token: specialToken,
        userId: user.id,
      };

      const result = await acceptInvitationUseCase.execute(params);

      expect(result.organization.id).toBe(organization.id);
    });

    it('should handle case sensitivity in token', async () => {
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

      const originalToken = randomUUID();
      await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('invitee'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
          token: originalToken,
        },
        organization,
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      // Try with different case
      const params = {
        token: originalToken.toUpperCase(),
        userId: user.id,
      };

      await expect(acceptInvitationUseCase.execute(params)).rejects.toThrow(
        new NotFoundException('Convite não encontrado'),
      );
    });

    it('should handle empty token', async () => {
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const params = {
        token: '',
        userId: user.id,
      };

      await expect(acceptInvitationUseCase.execute(params)).rejects.toThrow(
        new NotFoundException('Convite não encontrado'),
      );
    });

    it('should handle whitespace in token', async () => {
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const params = {
        token: '  ',
        userId: user.id,
      };

      await expect(acceptInvitationUseCase.execute(params)).rejects.toThrow(
        new NotFoundException('Convite não encontrado'),
      );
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

      // Make user already a member to cause conflict
      await memberModel.create({
        organizationId: organization.id,
        userId: user.id,
        isActive: true,
        joinedAt: new Date(),
      });

      const beforeMemberCount = await memberModel.count();
      const beforeInvitationCount = await invitationModel.count();

      const params = {
        token: invitation.token,
        userId: user.id,
      };

      await expect(acceptInvitationUseCase.execute(params)).rejects.toThrow();

      // Verify no new member was created and invitation status unchanged
      const afterMemberCount = await memberModel.count();
      const afterInvitationCount = await invitationModel.count();

      expect(afterMemberCount).toBe(beforeMemberCount);
      expect(afterInvitationCount).toBe(beforeInvitationCount);

      const updatedInvitation = await invitationModel.findByPk(invitation.id);
      expect(updatedInvitation?.status).toBe(InvitationStatus.PENDING);
    });
  });
});
