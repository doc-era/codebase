import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { ResolveSecurityAlertUseCase } from './resolve-security-alert.useCase';
import { Sequelize } from 'sequelize-typescript';
import SecurityAlert from '../../../database/models/security-alert.model';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createUser } from '../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../tests/factories/organizationMember.factory';
import { createSecurityAlert } from '../../../../tests/factories/security-alert.factory';
import { generateUniqueEmail } from '../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';

describe('ResolveSecurityAlertUseCase', () => {
  let module: TestingModule;
  let resolveSecurityAlertUseCase: ResolveSecurityAlertUseCase;
  let sequelize: Sequelize;
  let securityAlertModel: typeof SecurityAlert;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ResolveSecurityAlertUseCase],
    }).compile();

    resolveSecurityAlertUseCase = module.get<ResolveSecurityAlertUseCase>(
      ResolveSecurityAlertUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    securityAlertModel = sequelize.models.SecurityAlert as typeof SecurityAlert;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should resolve security alert', async () => {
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
        },
      });

      const alert = await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'mass_download',
          description: 'Mass download detected',
          severity: 'high',
        },
      });

      const result = await resolveSecurityAlertUseCase.execute({
        organizationId: organization.id,
        alertId: alert.id,
        resolvedByMemberId: member.id,
        resolutionNotes: 'Investigated and verified legitimate activity',
      });

      expect(result.success).toBe(true);

      // Fetch the alert again to verify it was updated
      const updatedAlert = await securityAlertModel.findByPk(alert.id);
      expect(updatedAlert).toMatchObject({
        id: alert.id,
        alertType: 'mass_download',
        description: 'Mass download detected',
        severity: 'high',
      });
      expect(updatedAlert?.resolvedAt).toBeDefined();
      expect(updatedAlert?.resolvedAt).toBeInstanceOf(Date);
    });

    it('should update resolved status to true', async () => {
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
        },
      });

      const alert = await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'unusual_access',
          description: 'Unusual access pattern',
          severity: 'medium',
        },
      });

      await resolveSecurityAlertUseCase.execute({
        organizationId: organization.id,
        alertId: alert.id,
        resolvedByMemberId: member.id,
        resolutionNotes: 'Resolved',
      });

      // Verify in database
      const updatedAlert = await securityAlertModel.findByPk(alert.id);
      expect(updatedAlert?.resolvedAt).not.toBeNull();
    });

    it('should set resolvedByMemberId', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const resolver = await createUser({
        data: { email: generateUniqueEmail('resolver') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const resolverMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: resolver.id,
        },
      });

      const alert = await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'failed_attempts',
          description: 'Failed login attempts',
          severity: 'low',
        },
      });

      const result = await resolveSecurityAlertUseCase.execute({
        organizationId: organization.id,
        alertId: alert.id,
        resolvedByMemberId: resolverMember.id,
        resolutionNotes: 'Password reset performed',
      });

      expect(result.success).toBe(true);

      // Verify in database
      const updatedAlert = await securityAlertModel.findByPk(alert.id);
      expect(updatedAlert?.resolvedByMemberId).toBe(resolverMember.id);
    });

    it('should set resolutionNotes', async () => {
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
        },
      });

      const alert = await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'suspicious_location',
          description: 'Login from unusual location',
          severity: 'high',
        },
      });

      const notes = 'User confirmed they were traveling';

      const result = await resolveSecurityAlertUseCase.execute({
        organizationId: organization.id,
        alertId: alert.id,
        resolvedByMemberId: member.id,
        resolutionNotes: notes,
      });

      expect(result.success).toBe(true);

      // Verify in database
      const updatedAlert = await securityAlertModel.findByPk(alert.id);
      expect(updatedAlert?.resolutionNotes).toBe(notes);
    });

    it('should set resolvedAt timestamp', async () => {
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
        },
      });

      const alert = await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'privilege_escalation',
          description: 'Privilege escalation attempt',
          severity: 'high',
        },
      });

      const beforeResolve = new Date();

      const result = await resolveSecurityAlertUseCase.execute({
        organizationId: organization.id,
        alertId: alert.id,
        resolvedByMemberId: member.id,
        resolutionNotes: 'Permission change reverted',
      });

      const afterResolve = new Date();

      expect(result.success).toBe(true);

      // Verify in database
      const updatedAlert = await securityAlertModel.findByPk(alert.id);
      expect(updatedAlert?.resolvedAt).toBeDefined();
      expect(updatedAlert?.resolvedAt!.getTime()).toBeGreaterThanOrEqual(
        beforeResolve.getTime(),
      );
      expect(updatedAlert?.resolvedAt!.getTime()).toBeLessThanOrEqual(
        afterResolve.getTime(),
      );
    });

    it('should return updated alert with member information', async () => {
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

      const resolver = await createUser({
        data: {
          email: generateUniqueEmail('resolver'),
          firstName: 'Admin',
          lastName: 'User',
        },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const resolverMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: resolver.id,
        },
      });

      const alert = await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'mass_download',
          description: 'Mass download',
          severity: 'high',
        },
      });

      const result = await resolveSecurityAlertUseCase.execute({
        organizationId: organization.id,
        alertId: alert.id,
        resolvedByMemberId: resolverMember.id,
        resolutionNotes: 'Reviewed and approved',
      });

      expect(result.success).toBe(true);

      // Verify in database with associations
      const updatedAlert = await securityAlertModel.findByPk(alert.id, {
        include: [{ association: 'member' }, { association: 'resolvedBy' }],
      });
      expect(updatedAlert?.memberId).toBe(member.id);
      expect(updatedAlert?.resolvedByMemberId).toBe(resolverMember.id);
    });
  });

  describe('Failure Cases', () => {
    it('should answer 404 with a code for non-existent alert ID', async () => {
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
        },
      });

      await expect(
        resolveSecurityAlertUseCase.execute({
          organizationId: organization.id,
          alertId: randomUUID(),
          resolvedByMemberId: member.id,
          resolutionNotes: 'Test',
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.audit.alertNotFound',
      });
    });

    it('should answer 404 with a code for alert in different organization', async () => {
      const org1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const org2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member1 = await createOrganizationMember({
        data: {
          organizationId: org1.id,
          userId: user.id,
        },
      });

      const member2 = await createOrganizationMember({
        data: {
          organizationId: org2.id,
          userId: user.id,
        },
      });

      const alert = await createSecurityAlert({
        data: {
          organizationId: org1.id,
          userId: user.id,
          memberId: member1.id,
          alertType: 'unusual_access',
          description: 'Unusual access',
          severity: 'medium',
        },
      });

      await expect(
        resolveSecurityAlertUseCase.execute({
          organizationId: org2.id,
          alertId: alert.id,
          resolvedByMemberId: member2.id,
          resolutionNotes: 'Test',
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.audit.alertNotFound',
      });
    });

    it('should allow re-resolving an alert (updating resolution)', async () => {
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
        },
      });

      const alert = await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'failed_attempts',
          description: 'Failed attempts',
          severity: 'low',
          resolvedAt: new Date(),
          resolvedByMemberId: member.id,
          resolutionNotes: 'Already resolved',
        },
      });

      const result = await resolveSecurityAlertUseCase.execute({
        organizationId: organization.id,
        alertId: alert.id,
        resolvedByMemberId: member.id,
        resolutionNotes: 'Updated resolution',
      });

      expect(result.success).toBe(true);

      // Verify the resolution notes were updated
      const updatedAlert = await securityAlertModel.findByPk(alert.id);
      expect(updatedAlert?.resolutionNotes).toBe('Updated resolution');
    });
  });

  describe('Edge Cases', () => {
    it('should handle resolution notes with special characters', async () => {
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
        },
      });

      const alert = await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'suspicious_location',
          description: 'Suspicious location',
          severity: 'high',
        },
      });

      const specialNotes = 'Resolution: "false positive" & <verified>';

      const result = await resolveSecurityAlertUseCase.execute({
        organizationId: organization.id,
        alertId: alert.id,
        resolvedByMemberId: member.id,
        resolutionNotes: specialNotes,
      });

      expect(result.success).toBe(true);

      // Verify in database
      const updatedAlert = await securityAlertModel.findByPk(alert.id);
      expect(updatedAlert?.resolutionNotes).toBe(specialNotes);
    });

    it('should handle very long resolution notes', async () => {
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
        },
      });

      const alert = await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'mass_download',
          description: 'Mass download',
          severity: 'high',
        },
      });

      const longNotes = 'A'.repeat(1000);

      const result = await resolveSecurityAlertUseCase.execute({
        organizationId: organization.id,
        alertId: alert.id,
        resolvedByMemberId: member.id,
        resolutionNotes: longNotes,
      });

      expect(result.success).toBe(true);
    });
  });
});
