import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../app.module';
import { ListInvitationsUseCase } from './list-invitations.useCase';
import { createUser } from '../../../../tests/factories/user.factory';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createOrganizationPermissionSet } from '../../../../tests/factories/organizationPermissionSet.factory';
import { createOrganizationInvitation } from '../../../../tests/factories/organizationInvitation.factory';
import { generateUniqueEmail } from '../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';
import { InvitationStatus } from '../../../database/models/organization-invitation.model';

describe('ListInvitationsUseCase', () => {
  let module: TestingModule;
  let listInvitationsUseCase: ListInvitationsUseCase;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    listInvitationsUseCase = module.get<ListInvitationsUseCase>(
      ListInvitationsUseCase,
    );
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list all invitations for organization', async () => {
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
        },
      });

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
          status: InvitationStatus.ACCEPTED,
          invitedBy: inviter.id,
        },
        organization,
      });

      const params = {
        organizationId: organization.id,
      };

      const result = await listInvitationsUseCase.execute(params);

      expect(result.invitations).toHaveLength(2);
      expect(result.invitations.map((inv) => inv.id)).toContain(invitation1.id);
      expect(result.invitations.map((inv) => inv.id)).toContain(invitation2.id);
    });

    it('should filter invitations by status', async () => {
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

      const pendingInvitation = await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('pending'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
        },
        organization,
      });

      const acceptedInvitation = await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('accepted'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.ACCEPTED,
          invitedBy: inviter.id,
        },
        organization,
      });

      const cancelledInvitation = await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('cancelled'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.CANCELLED,
          invitedBy: inviter.id,
        },
        organization,
      });

      // Test pending filter
      const pendingParams = {
        organizationId: organization.id,
        status: InvitationStatus.PENDING,
      };

      const pendingResult = await listInvitationsUseCase.execute(pendingParams);
      expect(pendingResult.invitations).toHaveLength(1);
      expect(pendingResult.invitations[0].id).toBe(pendingInvitation.id);
      expect(pendingResult.invitations[0].status).toBe(
        InvitationStatus.PENDING,
      );

      // Test accepted filter
      const acceptedParams = {
        organizationId: organization.id,
        status: InvitationStatus.ACCEPTED,
      };

      const acceptedResult =
        await listInvitationsUseCase.execute(acceptedParams);
      expect(acceptedResult.invitations).toHaveLength(1);
      expect(acceptedResult.invitations[0].id).toBe(acceptedInvitation.id);
      expect(acceptedResult.invitations[0].status).toBe(
        InvitationStatus.ACCEPTED,
      );

      // Test cancelled filter
      const cancelledParams = {
        organizationId: organization.id,
        status: InvitationStatus.CANCELLED,
      };

      const cancelledResult =
        await listInvitationsUseCase.execute(cancelledParams);
      expect(cancelledResult.invitations).toHaveLength(1);
      expect(cancelledResult.invitations[0].id).toBe(cancelledInvitation.id);
      expect(cancelledResult.invitations[0].status).toBe(
        InvitationStatus.CANCELLED,
      );
    });

    it('should include all invitation details', async () => {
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
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
        },
        organization,
      });

      const params = {
        organizationId: organization.id,
      };

      const result = await listInvitationsUseCase.execute(params);

      expect(result.invitations).toHaveLength(1);
      const invitationData = result.invitations[0];

      expect(invitationData).toMatchObject({
        id: invitation.id,
        email: invitation.email,
        status: InvitationStatus.PENDING,
        invitedBy: {
          id: inviter.id,
          firstName: inviter.firstName,
          lastName: inviter.lastName,
          email: inviter.email,
        },
        permissionSet: {
          id: permissionSet.id,
          name: permissionSet.name,
          description: permissionSet.description,
        },
        createdAt: invitation.createdAt,
        acceptedAt: invitation.acceptedAt,
        cancelledAt: invitation.cancelledAt,
        cancelledBy: invitation.cancelledBy,
      });
    });

    it('should handle cancelled invitation with canceller details', async () => {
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

      const canceller = await createUser({
        data: {
          email: generateUniqueEmail('canceller'),
          firstName: 'Charlie',
          lastName: 'Wilson',
        },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Editor',
          description: 'Editor permissions',
        },
      });

      await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('invitee'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.CANCELLED,
          invitedBy: inviter.id,
          cancelledBy: canceller.id,
        },
        organization,
      });

      const params = {
        organizationId: organization.id,
        status: InvitationStatus.CANCELLED,
      };

      const result = await listInvitationsUseCase.execute(params);

      expect(result.invitations).toHaveLength(1);
      const invitationData = result.invitations[0];

      expect(invitationData.cancelledBy).toMatchObject({
        id: canceller.id,
        firstName: canceller.firstName,
        lastName: canceller.lastName,
        email: canceller.email,
      });
    });

    it('should return empty list when no invitations exist', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
      };

      const result = await listInvitationsUseCase.execute(params);

      expect(result.invitations).toHaveLength(0);
    });

    it('should handle invitations from different organizations', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: {
          email: generateUniqueEmail('inviter'),
          firstName: 'David',
          lastName: 'Lee',
        },
      });

      const permissionSet1 = await createOrganizationPermissionSet({
        organization: organization1,
        data: {
          name: 'Admin',
          description: 'Admin permissions',
        },
      });

      const permissionSet2 = await createOrganizationPermissionSet({
        organization: organization2,
        data: {
          name: 'Member',
          description: 'Member permissions',
        },
      });

      // Create invitations for both organizations
      await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('invitee1'),
          permissionSetId: permissionSet1.id,
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
        },
        organization: organization1,
      });

      await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('invitee2'),
          permissionSetId: permissionSet2.id,
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
        },
        organization: organization2,
      });

      // List invitations for organization1 only
      const params = {
        organizationId: organization1.id,
      };

      const result = await listInvitationsUseCase.execute(params);

      expect(result.invitations).toHaveLength(1);
      expect(result.invitations[0].permissionSet.name).toBe('Admin');
    });
  });

  describe('Edge Cases', () => {
    it('should handle organization with many invitations', async () => {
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
          name: 'Guest',
          description: 'Guest permissions',
        },
      });

      // Create many invitations
      const invitations = [];
      for (let i = 0; i < 10; i++) {
        const invitation = await createOrganizationInvitation({
          data: {
            email: generateUniqueEmail(`invitee${i}`),
            permissionSetId: permissionSet.id,
            status: InvitationStatus.PENDING,
            invitedBy: inviter.id,
          },
          organization,
        });
        invitations.push(invitation);
      }

      const params = {
        organizationId: organization.id,
      };

      const result = await listInvitationsUseCase.execute(params);

      expect(result.invitations).toHaveLength(10);
      expect(result.invitations.map((inv) => inv.id)).toEqual(
        expect.arrayContaining(invitations.map((inv) => inv.id)),
      );
    });

    it('should handle invitations with special characters in email', async () => {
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

      const specialEmails = [
        'user+tag@example.com',
        'user.name@example.com',
        'user_name@example.com',
        'user-name@example.com',
        'user@subdomain.example.com',
      ];

      for (const email of specialEmails) {
        await createOrganizationInvitation({
          data: {
            email,
            permissionSetId: permissionSet.id,
            status: InvitationStatus.PENDING,
            invitedBy: inviter.id,
          },
          organization,
        });
      }

      const params = {
        organizationId: organization.id,
      };

      const result = await listInvitationsUseCase.execute(params);

      expect(result.invitations).toHaveLength(5);
      expect(result.invitations.map((inv) => inv.email)).toEqual(
        expect.arrayContaining(specialEmails),
      );
    });

    it('should handle invitations with very long email addresses', async () => {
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

      const longEmail = `very.long.email.address.${'a'.repeat(50)}@very.long.domain.name.com`;
      await createOrganizationInvitation({
        data: {
          email: longEmail,
          permissionSetId: permissionSet.id,
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
        },
        organization,
      });

      const params = {
        organizationId: organization.id,
      };

      const result = await listInvitationsUseCase.execute(params);

      expect(result.invitations).toHaveLength(1);
      expect(result.invitations[0].email).toBe(longEmail);
    });

    it('should handle invitations with unicode characters in names', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: {
          email: generateUniqueEmail('inviter'),
          firstName: 'José',
          lastName: 'González',
        },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Supervisor',
          description: 'Supervisor permissions',
        },
      });

      await createOrganizationInvitation({
        data: {
          email: generateUniqueEmail('invitee'),
          permissionSetId: permissionSet.id,
          status: InvitationStatus.PENDING,
          invitedBy: inviter.id,
        },
        organization,
      });

      const params = {
        organizationId: organization.id,
      };

      const result = await listInvitationsUseCase.execute(params);

      expect(result.invitations).toHaveLength(1);
      expect(result.invitations[0].invitedBy.firstName).toBe('José');
      expect(result.invitations[0].invitedBy.lastName).toBe('González');
    });

    it('should handle concurrent invitation creation', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const inviter = await createUser({
        data: {
          email: generateUniqueEmail('inviter'),
          firstName: 'Iris',
          lastName: 'Thompson',
        },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Director',
          description: 'Director permissions',
        },
      });

      // Create invitations concurrently
      const invitations = await Promise.all([
        createOrganizationInvitation({
          data: {
            email: generateUniqueEmail('invitee1'),
            permissionSetId: permissionSet.id,
            status: InvitationStatus.PENDING,
            invitedBy: inviter.id,
          },
          organization,
        }),
        createOrganizationInvitation({
          data: {
            email: generateUniqueEmail('invitee2'),
            permissionSetId: permissionSet.id,
            status: InvitationStatus.PENDING,
            invitedBy: inviter.id,
          },
          organization,
        }),
        createOrganizationInvitation({
          data: {
            email: generateUniqueEmail('invitee3'),
            permissionSetId: permissionSet.id,
            status: InvitationStatus.PENDING,
            invitedBy: inviter.id,
          },
          organization,
        }),
      ]);

      const params = {
        organizationId: organization.id,
      };

      const result = await listInvitationsUseCase.execute(params);

      expect(result.invitations).toHaveLength(3);
      expect(result.invitations.map((inv) => inv.id)).toEqual(
        expect.arrayContaining(invitations.map((inv) => inv.id)),
      );
    });
  });
});
