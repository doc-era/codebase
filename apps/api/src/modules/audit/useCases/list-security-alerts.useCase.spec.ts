import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { ListSecurityAlertsUseCase } from './list-security-alerts.useCase';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createUser } from '../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../tests/factories/organizationMember.factory';
import { createSecurityAlert } from '../../../../tests/factories/security-alert.factory';
import { generateUniqueEmail } from '../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';

describe('ListSecurityAlertsUseCase', () => {
  let module: TestingModule;
  let listSecurityAlertsUseCase: ListSecurityAlertsUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ListSecurityAlertsUseCase],
    }).compile();

    listSecurityAlertsUseCase = module.get<ListSecurityAlertsUseCase>(
      ListSecurityAlertsUseCase,
    );
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list security alerts for organization', async () => {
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

      await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'mass_download',
          description: 'Multiple downloads detected',
          severity: 'high',
        },
      });

      await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'unusual_access',
          description: 'Unusual access pattern',
          severity: 'medium',
        },
      });

      const result = await listSecurityAlertsUseCase.execute({
        organizationId: organization.id,
      });

      expect(result.alerts).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.hasMore).toBe(false);
    });

    it('should filter by alert type', async () => {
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

      await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'failed_attempts',
          description: 'Failed login attempts',
          severity: 'medium',
        },
      });

      await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'suspicious_location',
          description: 'Login from unusual location',
          severity: 'high',
        },
      });

      const result = await listSecurityAlertsUseCase.execute({
        organizationId: organization.id,
        alertType: 'failed_attempts',
      });

      expect(result.alerts).toHaveLength(1);
      expect(result.alerts[0].alertType).toBe('failed_attempts');
    });

    it('should filter by severity', async () => {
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

      await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'mass_download',
          description: 'Mass download',
          severity: 'high',
        },
      });

      await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'unusual_access',
          description: 'Unusual access',
          severity: 'low',
        },
      });

      const result = await listSecurityAlertsUseCase.execute({
        organizationId: organization.id,
        severity: 'high',
      });

      expect(result.alerts).toHaveLength(1);
      expect(result.alerts[0].severity).toBe('high');
    });

    it('should filter by resolved status', async () => {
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

      await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'mass_download',
          description: 'Mass download - resolved',
          severity: 'high',
          resolvedAt: new Date(),
          resolvedByMemberId: member.id,
          resolutionNotes: 'False positive',
        },
      });

      await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'unusual_access',
          description: 'Unusual access - unresolved',
          severity: 'medium',
        },
      });

      const result = await listSecurityAlertsUseCase.execute({
        organizationId: organization.id,
        resolved: false,
      });

      expect(result.alerts).toHaveLength(1);
      expect(result.alerts[0].resolvedAt).toBeNull();
    });

    it('should support pagination', async () => {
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

      // Create 5 alerts
      for (let i = 0; i < 5; i++) {
        await createSecurityAlert({
          data: {
            organizationId: organization.id,
            userId: user.id,
            memberId: member.id,
            alertType: 'unusual_access',
            description: `Alert ${i}`,
            severity: 'medium',
          },
        });
      }

      // Get first page
      const page1 = await listSecurityAlertsUseCase.execute({
        organizationId: organization.id,
        limit: 2,
        offset: 0,
      });

      expect(page1.alerts).toHaveLength(2);
      expect(page1.total).toBe(5);
      expect(page1.hasMore).toBe(true);

      // Get second page
      const page2 = await listSecurityAlertsUseCase.execute({
        organizationId: organization.id,
        limit: 2,
        offset: 2,
      });

      expect(page2.alerts).toHaveLength(2);
      expect(page2.total).toBe(5);
      expect(page2.hasMore).toBe(true);

      // Get third page
      const page3 = await listSecurityAlertsUseCase.execute({
        organizationId: organization.id,
        limit: 2,
        offset: 4,
      });

      expect(page3.alerts).toHaveLength(1);
      expect(page3.total).toBe(5);
      expect(page3.hasMore).toBe(false);
    });

    it('should include member information (who triggered alert)', async () => {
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
        },
      });

      await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'privilege_escalation',
          description: 'Privilege escalation detected',
          severity: 'high',
        },
      });

      const result = await listSecurityAlertsUseCase.execute({
        organizationId: organization.id,
      });

      expect(result.alerts).toHaveLength(1);
      expect(result.alerts[0].memberName).toBe('John Doe');
    });

    it('should include resolvedBy member information', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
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

      await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'suspicious_location',
          description: 'Suspicious location',
          severity: 'medium',
          resolvedAt: new Date(),
          resolvedByMemberId: resolverMember.id,
          resolutionNotes: 'Verified legitimate access',
        },
      });

      const result = await listSecurityAlertsUseCase.execute({
        organizationId: organization.id,
      });

      expect(result.alerts).toHaveLength(1);
      expect(result.alerts[0].resolvedByName).toBe('Admin User');
    });

    it('should calculate hasMore correctly', async () => {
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

      // Create exactly 3 alerts
      for (let i = 0; i < 3; i++) {
        await createSecurityAlert({
          data: {
            organizationId: organization.id,
            userId: user.id,
            memberId: member.id,
            alertType: 'unusual_access',
            description: `Alert ${i}`,
            severity: 'medium',
          },
        });
      }

      // Request exactly the amount we have
      const result = await listSecurityAlertsUseCase.execute({
        organizationId: organization.id,
        limit: 3,
        offset: 0,
      });

      expect(result.alerts).toHaveLength(3);
      expect(result.total).toBe(3);
      expect(result.hasMore).toBe(false);
    });
  });

  describe('Failure Cases', () => {
    it('should return empty array for organization with no alerts', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const result = await listSecurityAlertsUseCase.execute({
        organizationId: organization.id,
      });

      expect(result.alerts).toHaveLength(0);
      expect(result.total).toBe(0);
      expect(result.hasMore).toBe(false);
    });
  });

  describe('Edge Cases', () => {
    it('should handle only unresolved alerts', async () => {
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

      // Create resolved alert
      await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'mass_download',
          description: 'Resolved alert',
          severity: 'high',
          resolvedAt: new Date(),
          resolvedByMemberId: member.id,
        },
      });

      // Create unresolved alerts
      await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'unusual_access',
          description: 'Unresolved alert 1',
          severity: 'medium',
        },
      });

      await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'failed_attempts',
          description: 'Unresolved alert 2',
          severity: 'low',
        },
      });

      const result = await listSecurityAlertsUseCase.execute({
        organizationId: organization.id,
        resolved: false,
      });

      expect(result.alerts).toHaveLength(2);
      expect(result.alerts.every((alert) => alert.resolvedAt === null)).toBe(
        true,
      );
    });

    it('should handle only resolved alerts', async () => {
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

      // Create unresolved alert
      await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'unusual_access',
          description: 'Unresolved alert',
          severity: 'medium',
        },
      });

      // Create resolved alerts
      await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'mass_download',
          description: 'Resolved alert 1',
          severity: 'high',
          resolvedAt: new Date(),
          resolvedByMemberId: member.id,
        },
      });

      await createSecurityAlert({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          alertType: 'failed_attempts',
          description: 'Resolved alert 2',
          severity: 'low',
          resolvedAt: new Date(),
          resolvedByMemberId: member.id,
        },
      });

      const result = await listSecurityAlertsUseCase.execute({
        organizationId: organization.id,
        resolved: true,
      });

      expect(result.alerts).toHaveLength(2);
      expect(result.alerts.every((alert) => alert.resolvedAt !== null)).toBe(
        true,
      );
    });
  });

  describe('Description key', () => {
    it('returns the key and params, and keeps the stored text for old rows', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      await createSecurityAlert({
        data: {
          organizationId: organization.id,
          alertType: 'failed_attempts',
          description: '6 acessos negados em 10 minutos',
          descriptionKey: 'audit.alerts.failedAttempts',
          descriptionParams: { count: 6, minutes: 10 },
          createdAt: new Date(Date.now() - 1000),
        },
      });
      await createSecurityAlert({
        data: {
          organizationId: organization.id,
          alertType: 'privilege_escalation',
          description: 'As permissões de um membro foram alteradas',
          createdAt: new Date(Date.now() - 2000),
        },
      });

      const { alerts } = await listSecurityAlertsUseCase.execute({
        organizationId: organization.id,
      });

      expect(alerts[0]).toMatchObject({
        description: '6 acessos negados em 10 minutos',
        descriptionKey: 'audit.alerts.failedAttempts',
        descriptionParams: { count: 6, minutes: 10 },
      });
      expect(alerts[1]).toMatchObject({
        description: 'As permissões de um membro foram alteradas',
        descriptionKey: null,
        descriptionParams: null,
      });
    });
  });
});
