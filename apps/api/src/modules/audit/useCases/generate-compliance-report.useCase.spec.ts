import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { GenerateComplianceReportUseCase } from './generate-compliance-report.useCase';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createUser } from '../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../tests/factories/organizationMember.factory';
import { createAuditLog } from '../../../../tests/factories/audit-log.factory';
import { generateUniqueEmail } from '../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';
import { subDays } from 'date-fns';
import { AuditAction } from '../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../database/enums/audit-resource-type.enum';

describe('GenerateComplianceReportUseCase', () => {
  let module: TestingModule;
  let generateComplianceReportUseCase: GenerateComplianceReportUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [GenerateComplianceReportUseCase],
    }).compile();

    generateComplianceReportUseCase =
      module.get<GenerateComplianceReportUseCase>(
        GenerateComplianceReportUseCase,
      );
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should generate LGPD compliance report', async () => {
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

      const now = new Date();
      const dateFrom = subDays(now, 30);

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.VIEW,
          resourceType: AuditResourceType.DOCUMENT,
          createdAt: now,
        },
      });

      const result = await generateComplianceReportUseCase.execute({
        organizationId: organization.id,
        standard: 'lgpd',
        dateFrom,
        dateTo: now,
      });

      expect(result).toMatchObject({
        standard: 'lgpd',
        organizationId: organization.id,
        generatedAt: expect.any(Date),
        reportPeriod: {
          from: dateFrom,
          to: now,
        },
      });
      expect(result.summary).toBeDefined();
      expect(result.sections).toBeDefined();
      expect(result.sections).toBeInstanceOf(Array);
    });

    it('should generate ISO 27001 compliance report', async () => {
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

      const now = new Date();
      const dateFrom = subDays(now, 30);

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.UPDATE_PERMISSIONS,
          resourceType: AuditResourceType.PERMISSION_SET,
          severity: 'critical',
          createdAt: now,
        },
      });

      const result = await generateComplianceReportUseCase.execute({
        organizationId: organization.id,
        standard: 'iso27001',
        dateFrom,
        dateTo: now,
      });

      expect(result).toMatchObject({
        standard: 'iso27001',
        organizationId: organization.id,
      });
      expect(result.summary).toBeDefined();
      expect(result.sections).toBeDefined();
    });

    it('should generate SOC 2 compliance report', async () => {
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

      const now = new Date();
      const dateFrom = subDays(now, 30);

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.DELETE,
          resourceType: AuditResourceType.DOCUMENT,
          severity: 'critical',
          createdAt: now,
        },
      });

      const result = await generateComplianceReportUseCase.execute({
        organizationId: organization.id,
        standard: 'soc2',
        dateFrom,
        dateTo: now,
      });

      expect(result).toMatchObject({
        standard: 'soc2',
        organizationId: organization.id,
      });
      expect(result.summary).toBeDefined();
      expect(result.sections).toBeDefined();
    });

    it('should include summary statistics', async () => {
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

      const now = new Date();
      const dateFrom = subDays(now, 30);

      // Create various log types
      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.VIEW,
          resourceType: AuditResourceType.DOCUMENT,
          createdAt: now,
        },
      });

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.EDIT,
          resourceType: AuditResourceType.DOCUMENT,
          createdAt: now,
        },
      });

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.DELETE,
          resourceType: AuditResourceType.FOLDER,
          severity: 'critical',
          createdAt: now,
        },
      });

      const result = await generateComplianceReportUseCase.execute({
        organizationId: organization.id,
        standard: 'lgpd',
        dateFrom,
        dateTo: now,
      });

      expect(result.summary).toMatchObject({
        totalActions: expect.any(Number),
        criticalActions: expect.any(Number),
        securityAlerts: expect.any(Number),
        unresolvedAlerts: expect.any(Number),
      });
      expect(result.summary.totalActions).toBe(3);
    });

    it('should include access logs for LGPD with targetUserId', async () => {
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

      const now = new Date();
      const dateFrom = subDays(now, 30);

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.VIEW,
          resourceType: AuditResourceType.DOCUMENT,
          createdAt: now,
        },
      });

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.DOWNLOAD,
          resourceType: AuditResourceType.DOCUMENT,
          createdAt: now,
        },
      });

      const result = await generateComplianceReportUseCase.execute({
        organizationId: organization.id,
        standard: 'lgpd',
        dateFrom,
        dateTo: now,
        targetUserId: user.id,
      });

      expect(result.sections).toBeDefined();
      expect(result.sections.length).toBeGreaterThan(0);
      // The report should have sections with data about the specific user
      const accessSection = result.sections.find((s) =>
        s.title.toLowerCase().includes('acesso'),
      );
      expect(accessSection).toBeDefined();
    });

    it('should include authentication events', async () => {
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

      const now = new Date();
      const dateFrom = subDays(now, 30);

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.VIEW,
          resourceType: AuditResourceType.USER,
          metadata: {
            details: { event: 'login' },
          },
          createdAt: now,
        },
      });

      const result = await generateComplianceReportUseCase.execute({
        organizationId: organization.id,
        standard: 'iso27001',
        dateFrom,
        dateTo: now,
      });

      expect(result.sections).toBeDefined();
    });

    it('should include permission changes', async () => {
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

      const now = new Date();
      const dateFrom = subDays(now, 30);

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.UPDATE_PERMISSIONS,
          resourceType: AuditResourceType.PERMISSION_SET,
          metadata: {
            before: { permissions: ['view'] },
            after: { permissions: ['view', 'edit'] },
          },
          createdAt: now,
        },
      });

      const result = await generateComplianceReportUseCase.execute({
        organizationId: organization.id,
        standard: 'soc2',
        dateFrom,
        dateTo: now,
      });

      expect(result.sections).toBeDefined();
      expect(result.sections.length).toBeGreaterThan(0);
    });

    it('should include data modifications', async () => {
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

      const now = new Date();
      const dateFrom = subDays(now, 30);

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.EDIT,
          resourceType: AuditResourceType.DOCUMENT,
          metadata: {
            before: { status: 'draft' },
            after: { status: 'published' },
          },
          createdAt: now,
        },
      });

      const result = await generateComplianceReportUseCase.execute({
        organizationId: organization.id,
        standard: 'lgpd',
        dateFrom,
        dateTo: now,
      });

      expect(result.sections).toBeDefined();
      expect(result.sections.length).toBeGreaterThan(0);
    });

    it('should include deletion events', async () => {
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

      const now = new Date();
      const dateFrom = subDays(now, 30);

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.DELETE,
          resourceType: AuditResourceType.DOCUMENT,
          severity: 'critical',
          metadata: {
            before: { name: 'Document to delete' },
            reason: 'User requested deletion',
          },
          createdAt: now,
        },
      });

      const result = await generateComplianceReportUseCase.execute({
        organizationId: organization.id,
        standard: 'lgpd',
        dateFrom,
        dateTo: now,
      });

      expect(result.sections).toBeDefined();
      expect(result.sections.length).toBeGreaterThan(0);
    });

    it('should calculate date ranges correctly', async () => {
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

      const dateFrom = new Date('2024-01-01T00:00:00.000Z');
      const dateTo = new Date('2024-01-31T23:59:59.999Z');

      // Create log outside range
      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.VIEW,
          resourceType: AuditResourceType.DOCUMENT,
          createdAt: new Date('2023-12-31T23:59:59.999Z'),
        },
      });

      // Create log inside range
      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.EDIT,
          resourceType: AuditResourceType.DOCUMENT,
          createdAt: new Date('2024-01-15T12:00:00.000Z'),
        },
      });

      const result = await generateComplianceReportUseCase.execute({
        organizationId: organization.id,
        standard: 'lgpd',
        dateFrom,
        dateTo,
      });

      expect(result.reportPeriod.from).toEqual(dateFrom);
      expect(result.reportPeriod.to).toEqual(dateTo);
      // Only the log inside the range should be included
      expect(result.summary.totalActions).toBe(1);
    });

    it('should format report with standard-specific sections', async () => {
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

      const now = new Date();
      const dateFrom = subDays(now, 30);

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.VIEW,
          resourceType: AuditResourceType.DOCUMENT,
          createdAt: now,
        },
      });

      const lgpdResult = await generateComplianceReportUseCase.execute({
        organizationId: organization.id,
        standard: 'lgpd',
        dateFrom,
        dateTo: now,
      });

      expect(lgpdResult.sections).toBeDefined();
      expect(lgpdResult.sections).toBeInstanceOf(Array);
      expect(lgpdResult.sections.length).toBeGreaterThan(0);
    });
  });

  describe('Failure Cases', () => {
    it('should return empty report when no logs in date range', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const dateFrom = new Date('2020-01-01T00:00:00.000Z');
      const dateTo = new Date('2020-01-31T23:59:59.999Z');

      const result = await generateComplianceReportUseCase.execute({
        organizationId: organization.id,
        standard: 'lgpd',
        dateFrom,
        dateTo,
      });

      expect(result.summary.totalActions).toBe(0);
    });
  });

  describe('Edge Cases', () => {
    it('should handle reports with thousands of log entries', async () => {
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

      const now = new Date();
      const dateFrom = subDays(now, 30);

      // Create 2000 logs
      for (let i = 0; i < 2000; i++) {
        await createAuditLog({
          data: {
            organizationId: organization.id,
            userId: user.id,
            memberId: member.id,
            action: AuditAction.VIEW,
            resourceType: AuditResourceType.DOCUMENT,
            createdAt: now,
          },
        });
      }

      const result = await generateComplianceReportUseCase.execute({
        organizationId: organization.id,
        standard: 'lgpd',
        dateFrom,
        dateTo: now,
      });

      expect(result.summary.totalActions).toBe(2000);
    });

    it('should handle missing geolocation data', async () => {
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

      const now = new Date();
      const dateFrom = subDays(now, 30);

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.VIEW,
          resourceType: AuditResourceType.DOCUMENT,
          geolocation: null,
          createdAt: now,
        },
      });

      const result = await generateComplianceReportUseCase.execute({
        organizationId: organization.id,
        standard: 'soc2',
        dateFrom,
        dateTo: now,
      });

      expect(result).toBeDefined();
      expect(result.summary.totalActions).toBe(1);
    });

    it('should generate LGPD report without targetUserId (all users)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user1 = await createUser({
        data: { email: generateUniqueEmail('user1') },
      });

      const user2 = await createUser({
        data: { email: generateUniqueEmail('user2') },
      });

      const member1 = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user1.id,
        },
      });

      const member2 = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user2.id,
        },
      });

      const now = new Date();
      const dateFrom = subDays(now, 30);

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user1.id,
          memberId: member1.id,
          action: AuditAction.VIEW,
          resourceType: AuditResourceType.DOCUMENT,
          createdAt: now,
        },
      });

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user2.id,
          memberId: member2.id,
          action: AuditAction.DOWNLOAD,
          resourceType: AuditResourceType.DOCUMENT,
          createdAt: now,
        },
      });

      const result = await generateComplianceReportUseCase.execute({
        organizationId: organization.id,
        standard: 'lgpd',
        dateFrom,
        dateTo: now,
        // No targetUserId - should include all users
      });

      expect(result.summary.totalActions).toBe(2);
    });
  });
});
