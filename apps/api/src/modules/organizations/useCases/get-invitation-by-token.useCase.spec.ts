import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { GetInvitationByTokenUseCase } from './get-invitation-by-token.useCase';
import { createUser } from '../../../../tests/factories/user.factory';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createOrganizationPermissionSet } from '../../../../tests/factories/organizationPermissionSet.factory';
import { createOrganizationInvitation } from '../../../../tests/factories/organizationInvitation.factory';
import { generateUniqueEmail } from '../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';
import { InvitationStatus } from '../../../database/models/organization-invitation.model';
import { randomUUID } from 'node:crypto';

describe('GetInvitationByTokenUseCase', () => {
  let module: TestingModule;
  let getInvitationByTokenUseCase: GetInvitationByTokenUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [GetInvitationByTokenUseCase],
    }).compile();

    getInvitationByTokenUseCase = module.get<GetInvitationByTokenUseCase>(
      GetInvitationByTokenUseCase,
    );
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should retrieve invitation with all details', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: {
          email: generateUniqueEmail('inviter'),
          firstName: 'John',
          lastName: 'Doe',
        },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Admin',
          description: 'Administrator permissions',
          systemKey: 'admin',
        },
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
      };

      const result = await getInvitationByTokenUseCase.execute(params);

      expect(result).toMatchObject({
        id: invitation.id,
        email: invitation.email,
        status: InvitationStatus.PENDING,
        organization: {
          id: organization.id,
          name: organization.name,
        },
        permissionSet: {
          id: permissionSet.id,
          name: permissionSet.name,
          description: permissionSet.description,
          systemKey: 'admin',
        },
        invitedBy: {
          firstName: inviter.firstName,
          lastName: inviter.lastName,
        },
        createdAt: invitation.createdAt,
        expiresAt: invitation.expiresAt,
        isExpired: false,
      });
    });

    it('should retrieve accepted invitation', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: {
          email: generateUniqueEmail('inviter'),
          firstName: 'Jane',
          lastName: 'Smith',
        },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Member',
          description: 'Member permissions',
        },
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

      const params = {
        token: invitation.token,
      };

      const result = await getInvitationByTokenUseCase.execute(params);

      expect(result.status).toBe(InvitationStatus.ACCEPTED);
      expect(result.organization.name).toBe(organization.name);
      expect(result.invitedBy.firstName).toBe('Jane');
    });

    it('should retrieve cancelled invitation', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: {
          email: generateUniqueEmail('inviter'),
          firstName: 'Bob',
          lastName: 'Johnson',
        },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Viewer',
          description: 'Viewer permissions',
        },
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

      const params = {
        token: invitation.token,
      };

      const result = await getInvitationByTokenUseCase.execute(params);

      expect(result.status).toBe(InvitationStatus.CANCELLED);
      expect(result.organization.name).toBe(organization.name);
      expect(result.invitedBy.firstName).toBe('Bob');
    });

    it('should handle invitation with special characters in token', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: {
          email: generateUniqueEmail('inviter'),
          firstName: 'Alice',
          lastName: 'Brown',
        },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Editor',
          description: 'Editor permissions',
        },
      });

      const specialToken = `token-${randomUUID()}-with-special-chars_123`;
      const invitation = await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('invitee'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
          token: specialToken,
        },
        organization,
      });

      const params = {
        token: specialToken,
      };

      const result = await getInvitationByTokenUseCase.execute(params);

      expect(result.id).toBe(invitation.id);
      expect(result.organization.name).toBe(organization.name);
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when token not found', async () => {
      const params = {
        token: 'non-existent-token',
      };

      await expect(
        getInvitationByTokenUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.invitations.notFound',
      });
    });

    it('should throw error when token is empty', async () => {
      const params = {
        token: '',
      };

      await expect(
        getInvitationByTokenUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.invitations.notFound',
      });
    });

    it('should throw error when token is whitespace', async () => {
      const params = {
        token: '   ',
      };

      await expect(
        getInvitationByTokenUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.invitations.notFound',
      });
    });

    it('should throw error when token has wrong format', async () => {
      const params = {
        token: 'invalid-format-token',
      };

      await expect(
        getInvitationByTokenUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.invitations.notFound',
      });
    });

    it('should throw error when token is null', async () => {
      const params = {
        token: null as any,
      };

      await expect(
        getInvitationByTokenUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.invitations.notFound',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle token with special characters', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: {
          email: generateUniqueEmail('inviter'),
          firstName: 'Eva',
          lastName: 'Garcia',
        },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Contributor',
          description: 'Contributor permissions',
        },
      });

      const specialToken = `token_${randomUUID()}-with.dots+and@symbols`;
      const invitation = await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('invitee'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
          token: specialToken,
        },
        organization,
      });

      const params = {
        token: specialToken,
      };

      const result = await getInvitationByTokenUseCase.execute(params);

      expect(result.id).toBe(invitation.id);
      expect(result.organization.name).toBe(organization.name);
    });

    it('should handle token with unicode characters', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: {
          email: generateUniqueEmail('inviter'),
          firstName: 'François',
          lastName: 'Müller',
        },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Moderator',
          description: 'Moderator permissions',
        },
      });

      const unicodeToken = `token-${randomUUID()}-with-émojis-🚀-and-ñ-characters`;
      const invitation = await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('invitee'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
          token: unicodeToken,
        },
        organization,
      });

      const params = {
        token: unicodeToken,
      };

      const result = await getInvitationByTokenUseCase.execute(params);

      expect(result.id).toBe(invitation.id);
      expect(result.organization.name).toBe(organization.name);
    });

    it('should handle token with spaces', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: {
          email: generateUniqueEmail('inviter'),
          firstName: 'Grace',
          lastName: 'Taylor',
        },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Reviewer',
          description: 'Reviewer permissions',
        },
      });

      const spacedToken = `token ${randomUUID()} with spaces`;
      const invitation = await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('invitee'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
          token: spacedToken,
        },
        organization,
      });

      const params = {
        token: spacedToken,
      };

      const result = await getInvitationByTokenUseCase.execute(params);

      expect(result.id).toBe(invitation.id);
      expect(result.organization.name).toBe(organization.name);
    });
  });
});
