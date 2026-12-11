import { SendEmailUseCase } from '../../email/sendEmail.useCase';
import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../tests/mocks/email.mockModule';
import { InviteUserUseCase } from './invite-user.useCase';
import { Sequelize } from 'sequelize-typescript';
import OrganizationInvitation from '../../../database/models/organization-invitation.model';
import OrganizationMember from '../../../database/models/organization-member.model';
import { createUser } from '../../../../tests/factories/user.factory';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createOrganizationPermissionSet } from '../../../../tests/factories/organizationPermissionSet.factory';
import { createOrganizationInvitation } from '../../../../tests/factories/organizationInvitation.factory';
import { generateUniqueEmail } from '../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';
import { InvitationStatus } from '../../../database/models/organization-invitation.model';
import { randomUUID } from 'node:crypto';

describe('InviteUserUseCase', () => {
  let module: TestingModule;
  let inviteUserUseCase: InviteUserUseCase;
  let sequelize: Sequelize;
  let invitationModel: typeof OrganizationInvitation;
  let memberModel: typeof OrganizationMember;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
      providers: [InviteUserUseCase],
    }).compile();

    inviteUserUseCase = module.get<InviteUserUseCase>(InviteUserUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    invitationModel = sequelize.models
      .OrganizationInvitation as typeof OrganizationInvitation;
    memberModel = sequelize.models
      .OrganizationMember as typeof OrganizationMember;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should create invitation for new user', async () => {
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

      const email = generateUniqueEmail('invitee');

      const params = {
        organizationId: organization.id,
        email,
        invitedBy: inviter.id,
        permissionSetId: permissionSet.id,
      };

      const result = await inviteUserUseCase.execute(params);

      expect(result).toMatchObject({
        email,
        organizationId: organization.id,
        permissionSetId: permissionSet.id,
        status: InvitationStatus.PENDING,
      });
      expect(result.id).toBeDefined();
      expect(result.createdAt).toBeDefined();

      // Verify invitation was created in database
      const invitation = await invitationModel.findByPk(result.id);
      expect(invitation).toBeDefined();
      expect(invitation?.email).toBe(email);
      expect(invitation?.organizationId).toBe(organization.id);
      expect(invitation?.permissionSetId).toBe(permissionSet.id);
      expect(invitation?.invitedBy).toBe(inviter.id);
      expect(invitation?.status).toBe(InvitationStatus.PENDING);
      expect(invitation?.token).toBeDefined();

      // Expires in 7 days
      const sevenDays = 7 * 24 * 60 * 60 * 1000;
      expect(
        Math.abs(invitation!.expiresAt.getTime() - (Date.now() + sevenDays)),
      ).toBeLessThan(60 * 1000);
    });

    it('should create invitation for existing user not in organization', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: { email: generateUniqueEmail('inviter') },
      });

      const existingUser = await createUser({
        data: { email: generateUniqueEmail('existing') },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: { name: 'Member' },
      });

      const params = {
        organizationId: organization.id,
        email: existingUser.email,
        invitedBy: inviter.id,
        permissionSetId: permissionSet.id,
      };

      const result = await inviteUserUseCase.execute(params);

      expect(result).toMatchObject({
        email: existingUser.email,
        organizationId: organization.id,
        permissionSetId: permissionSet.id,
        status: InvitationStatus.PENDING,
      });

      // Verify invitation was created
      const invitation = await invitationModel.findByPk(result.id);
      expect(invitation).toBeDefined();
    });

    it('should generate unique token for each invitation', async () => {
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

      const email1 = generateUniqueEmail('invitee1');
      const email2 = generateUniqueEmail('invitee2');

      const params1 = {
        organizationId: organization.id,
        email: email1,
        invitedBy: inviter.id,
        permissionSetId: permissionSet.id,
      };

      const params2 = {
        organizationId: organization.id,
        email: email2,
        invitedBy: inviter.id,
        permissionSetId: permissionSet.id,
      };

      const result1 = await inviteUserUseCase.execute(params1);
      const result2 = await inviteUserUseCase.execute(params2);

      const invitation1 = await invitationModel.findByPk(result1.id);
      const invitation2 = await invitationModel.findByPk(result2.id);

      expect(invitation1?.token).toBeDefined();
      expect(invitation2?.token).toBeDefined();
      expect(invitation1?.token).not.toBe(invitation2?.token);
    });

    it('should handle valid email formats', async () => {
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

      const validEmails = [
        'user@example.com',
        'user.name@example.com',
        'user+tag@example.com',
        'user123@example.org',
        'test@subdomain.example.com',
      ];

      for (const email of validEmails) {
        const params = {
          organizationId: organization.id,
          email,
          invitedBy: inviter.id,
          permissionSetId: permissionSet.id,
        };

        const result = await inviteUserUseCase.execute(params);
        expect(result.email).toBe(email);
      }
    });

    it('should create invitation with correct timestamps', async () => {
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

      const email = generateUniqueEmail('invitee');
      const beforeInvitation = new Date();

      const params = {
        organizationId: organization.id,
        email,
        invitedBy: inviter.id,
        permissionSetId: permissionSet.id,
      };

      const result = await inviteUserUseCase.execute(params);
      const afterInvitation = new Date();

      expect(result.createdAt).toBeAfter(beforeInvitation);
      expect(result.createdAt).toBeBefore(afterInvitation);
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when permission set not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: { email: generateUniqueEmail('inviter') },
      });

      const email = generateUniqueEmail('invitee');

      const params = {
        organizationId: organization.id,
        email,
        invitedBy: inviter.id,
        permissionSetId: randomUUID(),
      };

      await expect(inviteUserUseCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.invitations.permissionSetNotFound',
      });
    });

    it('should throw error when permission set belongs to different organization', async () => {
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

      const email = generateUniqueEmail('invitee');

      const params = {
        organizationId: organization2.id,
        email,
        invitedBy: inviter.id,
        permissionSetId: permissionSet.id,
      };

      await expect(inviteUserUseCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.invitations.permissionSetNotFound',
      });
    });

    it('should throw error when user is already a member', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: { email: generateUniqueEmail('inviter') },
      });

      const existingUser = await createUser({
        data: { email: generateUniqueEmail('existing') },
      });

      // Make existing user a member
      await memberModel.create({
        organizationId: organization.id,
        userId: existingUser.id,
        isActive: true,
        joinedAt: new Date(),
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: { name: 'Member' },
      });

      const params = {
        organizationId: organization.id,
        email: existingUser.email,
        invitedBy: inviter.id,
        permissionSetId: permissionSet.id,
      };

      await expect(inviteUserUseCase.execute(params)).rejects.toMatchObject({
        status: 409,
        code: 'errors.invitations.userAlreadyMember',
      });
    });

    it('should throw error when pending invitation already exists', async () => {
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

      const email = generateUniqueEmail('invitee');

      // Create first invitation
      await createOrganizationInvitation({
        data: {
          email,
          permissionSetId: permissionSet.id,
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
        },
        organization,
      });

      const params = {
        organizationId: organization.id,
        email,
        invitedBy: inviter.id,
        permissionSetId: permissionSet.id,
      };

      await expect(inviteUserUseCase.execute(params)).rejects.toMatchObject({
        status: 409,
        code: 'errors.invitations.pending',
      });
    });

    it('should allow a new invitation when the pending one has expired', async () => {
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
      const email = generateUniqueEmail('invitee');

      const expiredInvitation = await createOrganizationInvitation({
        data: {
          email,
          permissionSetId: permissionSet.id,
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
          expiresAt: new Date(Date.now() - 1000),
        },
        organization,
      });

      const result = await inviteUserUseCase.execute({
        organizationId: organization.id,
        email,
        invitedBy: inviter.id,
        permissionSetId: permissionSet.id,
      });

      expect(result.id).not.toBe(expiredInvitation.id);
      expect(result.status).toBe(InvitationStatus.PENDING);
    });

    it('should allow invitation when previous invitation was cancelled', async () => {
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

      const email = generateUniqueEmail('invitee');

      // Create cancelled invitation
      const cancelledInvitation = await createOrganizationInvitation({
        data: {
          email,
          permissionSetId: permissionSet.id,
          status: InvitationStatus.CANCELLED,
          invitedBy: inviter.id,
        },
        organization,
      });

      const params = {
        organizationId: organization.id,
        email,
        invitedBy: inviter.id,
        permissionSetId: permissionSet.id,
      };

      const result = await inviteUserUseCase.execute(params);

      expect(result).toMatchObject({
        email,
        organizationId: organization.id,
        permissionSetId: permissionSet.id,
        status: InvitationStatus.PENDING,
      });

      // Verify new invitation was created
      const newInvitation = await invitationModel.findByPk(result.id);
      expect(newInvitation).toBeDefined();
      expect(newInvitation?.id).not.toBe(cancelledInvitation.id);
    });

    it('should allow invitation when previous invitation was accepted', async () => {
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

      const email = generateUniqueEmail('invitee');

      // Create accepted invitation
      await createOrganizationInvitation({
        data: {
          email,
          permissionSetId: permissionSet.id,
          status: InvitationStatus.ACCEPTED,
          invitedBy: inviter.id,
        },
        organization,
      });

      const params = {
        organizationId: organization.id,
        email,
        invitedBy: inviter.id,
        permissionSetId: permissionSet.id,
      };

      const result = await inviteUserUseCase.execute(params);

      expect(result).toMatchObject({
        email,
        organizationId: organization.id,
        permissionSetId: permissionSet.id,
        status: InvitationStatus.PENDING,
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle email case sensitivity', async () => {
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

      const baseEmail = generateUniqueEmail('invitee');
      const upperEmail = baseEmail.toUpperCase();
      const lowerEmail = baseEmail.toLowerCase();

      // Create invitation with lowercase email
      const params1 = {
        organizationId: organization.id,
        email: lowerEmail,
        invitedBy: inviter.id,
        permissionSetId: permissionSet.id,
      };

      const result1 = await inviteUserUseCase.execute(params1);

      // Try to create invitation with uppercase email (should fail)
      const params2 = {
        organizationId: organization.id,
        email: upperEmail,
        invitedBy: inviter.id,
        permissionSetId: permissionSet.id,
      };

      await expect(inviteUserUseCase.execute(params2)).rejects.toMatchObject({
        status: 409,
        code: 'errors.invitations.pending',
      });

      expect(result1.email).toBe(lowerEmail);
    });

    it('should handle very long email addresses', async () => {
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

      // Create very long email (but still valid)
      const longEmail = `very.long.email.address.${'a'.repeat(50)}@very.long.domain.name.com`;

      const params = {
        organizationId: organization.id,
        email: longEmail,
        invitedBy: inviter.id,
        permissionSetId: permissionSet.id,
      };

      const result = await inviteUserUseCase.execute(params);

      expect(result.email).toBe(longEmail);
    });

    it('should handle special characters in email', async () => {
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

      const specialEmails = [
        'user+tag@example.com',
        'user.name@example.com',
        'user_name@example.com',
        'user-name@example.com',
      ];

      for (const email of specialEmails) {
        const params = {
          organizationId: organization.id,
          email,
          invitedBy: inviter.id,
          permissionSetId: permissionSet.id,
        };

        const result = await inviteUserUseCase.execute(params);
        expect(result.email).toBe(email);
      }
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

      const email = generateUniqueEmail('invitee');

      // Create first invitation
      await createOrganizationInvitation({
        data: {
          email,
          permissionSetId: permissionSet.id,
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
        },
        organization,
      });

      const beforeCount = await invitationModel.count();

      const params = {
        organizationId: organization.id,
        email,
        invitedBy: inviter.id,
        permissionSetId: permissionSet.id,
      };

      // This should fail due to duplicate invitation
      await expect(inviteUserUseCase.execute(params)).rejects.toThrow();

      // Verify no new invitation was created
      const afterCount = await invitationModel.count();
      expect(afterCount).toBe(beforeCount);
    });

    it('should handle empty email string', async () => {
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

      const params = {
        organizationId: organization.id,
        email: '',
        invitedBy: inviter.id,
        permissionSetId: permissionSet.id,
      };

      await expect(inviteUserUseCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.invitations.invalidEmail',
      });
    });

    it('should handle whitespace in email', async () => {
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

      const params = {
        organizationId: organization.id,
        email: '  user@example.com  ',
        invitedBy: inviter.id,
        permissionSetId: permissionSet.id,
      };

      await expect(inviteUserUseCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.invitations.invalidEmail',
      });
    });
  });

  describe('email language', () => {
    let send: jest.SpyInstance;
    beforeEach(() => {
      send = jest
        .spyOn(module.get(SendEmailUseCase), 'execute')
        .mockResolvedValue(undefined as any);
    });
    afterEach(() => send.mockRestore());

    const invite = async (
      orgLanguage: 'pt-BR' | 'en',
      invitee: { exists?: 'pt-BR' | 'en' },
    ) => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName(), defaultLanguage: orgLanguage },
      });
      const inviter = await createUser({
        data: { email: generateUniqueEmail('inviter') },
      });
      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: { name: 'Admin' },
      });
      const email = generateUniqueEmail('invitee');
      if (invitee.exists) {
        await createUser({ data: { email, language: invitee.exists } });
      }
      await inviteUserUseCase.execute({
        organizationId: organization.id,
        email,
        invitedBy: inviter.id,
        permissionSetId: permissionSet.id,
      });
      return { arg: send.mock.calls[0][0] as any, organization };
    };

    it('uses the language of an existing user, whatever the organization', async () => {
      const { arg, organization } = await invite('pt-BR', { exists: 'en' });
      expect(arg.subject).toBe(`Invitation to join ${organization.name}`);
      expect(arg.html).toContain('been invited!');
      expect(arg.html).not.toContain('Você foi convidado');
    });

    it('uses the organization default language for a new address', async () => {
      const pt = await invite('pt-BR', {});
      expect(pt.arg.subject).toBe(`Convite para ${pt.organization.name}`);
      expect(pt.arg.html).toContain('Você foi convidado!');
      send.mockClear();
      const en = await invite('en', {});
      expect(en.arg.subject).toBe(`Invitation to join ${en.organization.name}`);
      expect(en.arg.html).toContain('been invited!');
    });
  });
});
