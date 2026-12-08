import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { ExportAuditLogsUseCase } from './export-audit-logs.useCase';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createUser } from '../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../tests/factories/organizationMember.factory';
import { createAuditLog } from '../../../../tests/factories/audit-log.factory';
import { generateUniqueEmail } from '../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';
import { subDays, addDays } from 'date-fns';
import * as crypto from 'node:crypto';
import { AuditAction } from '../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../database/enums/audit-resource-type.enum';

describe('ExportAuditLogsUseCase', () => {
  let module: TestingModule;
  let exportAuditLogsUseCase: ExportAuditLogsUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ExportAuditLogsUseCase],
    }).compile();

    exportAuditLogsUseCase = module.get<ExportAuditLogsUseCase>(
      ExportAuditLogsUseCase,
    );
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should export logs in JSON format', async () => {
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

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.VIEW,
          resourceType: AuditResourceType.DOCUMENT,
          resourceId: crypto.randomUUID(),
        },
      });

      const result = await exportAuditLogsUseCase.execute({
        organizationId: organization.id,
        format: 'json',
      });

      expect(result.data).toBeDefined();
      expect(result.hash).toBeDefined();

      const parsedData = JSON.parse(result.data);
      expect(parsedData).toHaveProperty('exportedAt');
      expect(parsedData).toHaveProperty('organizationId', organization.id);
      expect(parsedData).toHaveProperty('logs');
      expect(parsedData.logs).toBeInstanceOf(Array);
      expect(parsedData.logs).toHaveLength(1);
    });

    it('should export logs in CSV format', async () => {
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

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.EDIT,
          resourceType: AuditResourceType.DOCUMENT,
          resourceId: crypto.randomUUID(),
        },
      });

      const result = await exportAuditLogsUseCase.execute({
        organizationId: organization.id,
        format: 'csv',
      });

      expect(result.data).toBeDefined();
      expect(result.hash).toBeDefined();

      // Check that it has CSV format
      const lines = result.data.split('\n');
      expect(lines.length).toBeGreaterThan(1);
      expect(lines[0]).toContain('ID');
      expect(lines[0]).toContain('Action');
      expect(lines[0]).toContain('Resource Type');
    });

    it('should include SHA-256 hash for data integrity', async () => {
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

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.DELETE,
          resourceType: AuditResourceType.FOLDER,
        },
      });

      const result = await exportAuditLogsUseCase.execute({
        organizationId: organization.id,
        format: 'json',
      });

      // Verify hash
      const expectedHash = crypto
        .createHash('sha256')
        .update(result.data)
        .digest('hex');
      expect(result.hash).toBe(expectedHash);
    });

    it('should apply filters (dateFrom, dateTo, action, resourceType, memberId, severity)', async () => {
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

      // Create log that matches filters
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

      // Create log that doesn't match
      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.VIEW,
          resourceType: AuditResourceType.FOLDER,
          severity: 'info',
          createdAt: now,
        },
      });

      const result = await exportAuditLogsUseCase.execute({
        organizationId: organization.id,
        format: 'json',
        dateFrom: subDays(now, 1),
        dateTo: addDays(now, 1),
        action: AuditAction.DELETE,
        resourceType: 'document',
        severity: 'critical',
        memberId: member.id,
      });

      const parsedData = JSON.parse(result.data);
      expect(parsedData.logs).toHaveLength(1);
      expect(parsedData.logs[0].action).toBe('delete');
      expect(parsedData.logs[0].resourceType).toBe('document');
      expect(parsedData.logs[0].severity).toBe('critical');
    });

    it('should export all matching logs (no pagination)', async () => {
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

      // Create 150 logs
      for (let i = 0; i < 150; i++) {
        await createAuditLog({
          data: {
            organizationId: organization.id,
            userId: user.id,
            memberId: member.id,
            action: AuditAction.VIEW,
            resourceType: AuditResourceType.DOCUMENT,
          },
        });
      }

      const result = await exportAuditLogsUseCase.execute({
        organizationId: organization.id,
        format: 'json',
      });

      const parsedData = JSON.parse(result.data);
      expect(parsedData.logs).toHaveLength(150);
    });

    it('should format CSV with proper headers and data', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'Test',
          lastName: 'User',
        },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.SHARE,
          resourceType: AuditResourceType.DOCUMENT,
          resourceId: crypto.randomUUID(),
          ipAddress: '10.0.0.1',
        },
      });

      const result = await exportAuditLogsUseCase.execute({
        organizationId: organization.id,
        format: 'csv',
      });

      const lines = result.data.split('\n');
      const headers = lines[0].split(',');
      const dataRow = lines[1].split(',');

      expect(headers).toContain('ID');
      expect(headers).toContain('Action');
      expect(headers).toContain('Resource Type');
      expect(headers).toContain('Member Name');
      expect(dataRow).toContain(`"${AuditAction.SHARE}"`);
      expect(dataRow).toContain(`"${AuditResourceType.DOCUMENT}"`);
    });

    it('should include member names in export', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'Alice',
          lastName: 'Wonder',
        },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.APPROVE,
          resourceType: AuditResourceType.APPROVAL,
        },
      });

      const result = await exportAuditLogsUseCase.execute({
        organizationId: organization.id,
        format: 'json',
      });

      const parsedData = JSON.parse(result.data);
      expect(parsedData.logs[0].memberName).toBe('Alice Wonder');
    });
  });

  describe('Failure Cases', () => {
    it('should return empty export when no logs match filters', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const result = await exportAuditLogsUseCase.execute({
        organizationId: organization.id,
        format: 'json',
      });

      const parsedData = JSON.parse(result.data);
      expect(parsedData.logs).toHaveLength(0);
    });
  });

  describe('Edge Cases', () => {
    it('should handle large exports (1000+ logs)', async () => {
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

      // Create 1200 logs
      for (let i = 0; i < 1200; i++) {
        await createAuditLog({
          data: {
            organizationId: organization.id,
            userId: user.id,
            memberId: member.id,
            action: AuditAction.VIEW,
            resourceType: 'document',
          },
        });
      }

      const result = await exportAuditLogsUseCase.execute({
        organizationId: organization.id,
        format: 'json',
      });

      const parsedData = JSON.parse(result.data);
      expect(parsedData.logs.length).toBeGreaterThan(1000);
    });

    it('should escape special characters in CSV', async () => {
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

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.EDIT,
          resourceType: AuditResourceType.DOCUMENT,
          metadata: {
            details: {
              note: 'Contains "quotes" and, commas',
            },
          },
        },
      });

      const result = await exportAuditLogsUseCase.execute({
        organizationId: organization.id,
        format: 'csv',
      });

      expect(result.data).toBeDefined();
      // CSV should not break on special characters
      const lines = result.data.split('\n');
      expect(lines.length).toBeGreaterThan(1);
    });

    it('should handle null/undefined values in metadata', async () => {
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

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.DELETE,
          resourceType: AuditResourceType.DOCUMENT,
          metadata: {
            before: null,
            after: undefined,
            reason: 'Test',
          },
        },
      });

      const result = await exportAuditLogsUseCase.execute({
        organizationId: organization.id,
        format: 'json',
      });

      const parsedData = JSON.parse(result.data);
      expect(parsedData.logs).toHaveLength(1);
      expect(parsedData.logs[0].metadata).toBeDefined();
    });
  });
});
