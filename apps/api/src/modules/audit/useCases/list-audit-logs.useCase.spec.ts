import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { ListAuditLogsUseCase } from './list-audit-logs.useCase';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createUser } from '../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../tests/factories/organizationMember.factory';
import { createAuditLog } from '../../../../tests/factories/audit-log.factory';
import { generateUniqueEmail } from '../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';
import { subDays, addDays } from 'date-fns';
import { AuditAction } from '../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../database/enums/audit-resource-type.enum';
import { randomUUID } from 'node:crypto';

describe('ListAuditLogsUseCase', () => {
  let module: TestingModule;
  let listAuditLogsUseCase: ListAuditLogsUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ListAuditLogsUseCase],
    }).compile();

    listAuditLogsUseCase =
      module.get<ListAuditLogsUseCase>(ListAuditLogsUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list audit logs for organization', async () => {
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

      // Create audit logs
      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.VIEW,
          resourceType: AuditResourceType.DOCUMENT,
          resourceId: randomUUID(),
        },
      });

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.EDIT,
          resourceType: AuditResourceType.DOCUMENT,
          resourceId: randomUUID(),
        },
      });

      const result = await listAuditLogsUseCase.execute({
        organizationId: organization.id,
      });

      expect(result.logs).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.hasMore).toBe(false);
      expect(result.logs[0]).toMatchObject({
        id: expect.any(String),
        organizationId: organization.id,
        userId: user.id,
        memberId: member.id,
        action: expect.any(String),
        resourceType: expect.any(String),
        severity: expect.any(String),
        isSystemAction: false,
      });
    });

    it('should filter by date range (dateFrom and dateTo)', async () => {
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
      const past = subDays(now, 5);
      const future = addDays(now, 5);

      // Create log in the past
      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.VIEW,
          resourceType: AuditResourceType.DOCUMENT,
          createdAt: past,
        },
      });

      // Create log in the present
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

      const result = await listAuditLogsUseCase.execute({
        organizationId: organization.id,
        dateFrom: subDays(now, 1),
        dateTo: future,
      });

      expect(result.logs).toHaveLength(1);
      expect(result.logs[0].action).toBe('edit');
    });

    it('should filter by action type', async () => {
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
        },
      });

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.DELETE,
          resourceType: AuditResourceType.DOCUMENT,
        },
      });

      const result = await listAuditLogsUseCase.execute({
        organizationId: organization.id,
        action: AuditAction.DELETE,
      });

      expect(result.logs).toHaveLength(1);
      expect(result.logs[0].action).toBe(AuditAction.DELETE);
    });

    it('should filter by resource type', async () => {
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
        },
      });

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.VIEW,
          resourceType: AuditResourceType.FOLDER,
        },
      });

      const result = await listAuditLogsUseCase.execute({
        organizationId: organization.id,
        resourceType: 'folder',
      });

      expect(result.logs).toHaveLength(1);
      expect(result.logs[0].resourceType).toBe('folder');
    });

    it('should filter by member ID', async () => {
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

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user1.id,
          memberId: member1.id,
          action: AuditAction.VIEW,
          resourceType: AuditResourceType.DOCUMENT,
        },
      });

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user2.id,
          memberId: member2.id,
          action: AuditAction.VIEW,
          resourceType: AuditResourceType.DOCUMENT,
        },
      });

      const result = await listAuditLogsUseCase.execute({
        organizationId: organization.id,
        memberId: member1.id,
      });

      expect(result.logs).toHaveLength(1);
      expect(result.logs[0].memberId).toBe(member1.id);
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

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.VIEW,
          resourceType: AuditResourceType.DOCUMENT,
          severity: 'info',
        },
      });

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.DELETE,
          resourceType: AuditResourceType.DOCUMENT,
          severity: 'critical',
        },
      });

      const result = await listAuditLogsUseCase.execute({
        organizationId: organization.id,
        severity: 'critical',
      });

      expect(result.logs).toHaveLength(1);
      expect(result.logs[0].severity).toBe('critical');
    });

    it('should support pagination (limit, offset)', async () => {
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

      // Create 5 logs
      for (let i = 0; i < 5; i++) {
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

      // Get first page
      const page1 = await listAuditLogsUseCase.execute({
        organizationId: organization.id,
        limit: 2,
        offset: 0,
      });

      expect(page1.logs).toHaveLength(2);
      expect(page1.total).toBe(5);
      expect(page1.hasMore).toBe(true);

      // Get second page
      const page2 = await listAuditLogsUseCase.execute({
        organizationId: organization.id,
        limit: 2,
        offset: 2,
      });

      expect(page2.logs).toHaveLength(2);
      expect(page2.total).toBe(5);
      expect(page2.hasMore).toBe(true);

      // Get third page
      const page3 = await listAuditLogsUseCase.execute({
        organizationId: organization.id,
        limit: 2,
        offset: 4,
      });

      expect(page3.logs).toHaveLength(1);
      expect(page3.total).toBe(5);
      expect(page3.hasMore).toBe(false);
    });

    it('should return logs with member information (name, email)', async () => {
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

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.VIEW,
          resourceType: AuditResourceType.DOCUMENT,
        },
      });

      const result = await listAuditLogsUseCase.execute({
        organizationId: organization.id,
      });

      expect(result.logs).toHaveLength(1);
      expect(result.logs[0].memberName).toBe('John Doe');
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

      // Create exactly 3 logs
      for (let i = 0; i < 3; i++) {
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

      // Request exactly the amount we have
      const result = await listAuditLogsUseCase.execute({
        organizationId: organization.id,
        limit: 3,
        offset: 0,
      });

      expect(result.logs).toHaveLength(3);
      expect(result.total).toBe(3);
      expect(result.hasMore).toBe(false);
    });

    it('should handle multiple filters combined', async () => {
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

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.VIEW,
          resourceType: AuditResourceType.DOCUMENT,
          severity: 'info',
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

      const result = await listAuditLogsUseCase.execute({
        organizationId: organization.id,
        action: AuditAction.DELETE,
        resourceType: AuditResourceType.DOCUMENT,
        severity: 'critical',
        dateFrom: subDays(now, 1),
        dateTo: addDays(now, 1),
      });

      expect(result.logs).toHaveLength(1);
      expect(result.logs[0].action).toBe('delete');
      expect(result.logs[0].resourceType).toBe('document');
      expect(result.logs[0].severity).toBe('critical');
    });
  });

  describe('Failure Cases', () => {
    it('should return empty array for organization with no logs', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const result = await listAuditLogsUseCase.execute({
        organizationId: organization.id,
      });

      expect(result.logs).toHaveLength(0);
      expect(result.total).toBe(0);
      expect(result.hasMore).toBe(false);
    });

    it('should return empty array when filters match nothing', async () => {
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
        },
      });

      const result = await listAuditLogsUseCase.execute({
        organizationId: organization.id,
        action: AuditAction.DELETE, // Filter that won't match
      });

      expect(result.logs).toHaveLength(0);
      expect(result.total).toBe(0);
      expect(result.hasMore).toBe(false);
    });
  });

  describe('Edge Cases', () => {
    it('should handle very large result sets with pagination', async () => {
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

      // Create 100 logs
      for (let i = 0; i < 100; i++) {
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

      const result = await listAuditLogsUseCase.execute({
        organizationId: organization.id,
        limit: 50,
        offset: 0,
      });

      expect(result.logs).toHaveLength(50);
      expect(result.total).toBe(100);
      expect(result.hasMore).toBe(true);
    });

    it('should handle date boundaries correctly', async () => {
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

      const exactDate = new Date('2024-01-15T12:00:00.000Z');

      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.VIEW,
          resourceType: AuditResourceType.DOCUMENT,
          createdAt: exactDate,
        },
      });

      // Test exact date boundary
      const result = await listAuditLogsUseCase.execute({
        organizationId: organization.id,
        dateFrom: exactDate,
        dateTo: exactDate,
      });

      expect(result.logs).toHaveLength(1);
    });
  });
});
