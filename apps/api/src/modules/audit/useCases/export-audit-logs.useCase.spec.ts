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
import { PassThrough } from 'node:stream';
import { ExportAuditLogsController } from '../controllers/export-audit-logs.controller';

describe('ExportAuditLogsUseCase', () => {
  let module: TestingModule;
  let exportAuditLogsUseCase: ExportAuditLogsUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      controllers: [ExportAuditLogsController],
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

  describe('Streaming', () => {
    const originalBatchSize = ExportAuditLogsUseCase.BATCH_SIZE;

    afterEach(() => {
      (ExportAuditLogsUseCase as any).BATCH_SIZE = originalBatchSize;
    });

    const orgWithLogs = async (count: number, createdAt?: Date) => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'Bia',
          lastName: 'Lima',
        },
      });
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      for (let i = 0; i < count; i++) {
        await createAuditLog({
          data: {
            organizationId: organization.id,
            userId: user.id,
            memberId: member.id,
            action: AuditAction.EDIT,
            resourceType: AuditResourceType.DOCUMENT,
            metadata: {
              reason: `say "hi", ${i}\nline`,
              details: { list: [1, { a: [] }] },
            },
            createdAt,
          },
        });
      }
      return organization.id;
    };

    const readBody = async (body: AsyncIterable<string>) => {
      let text = '';
      for await (const piece of body) text += piece;
      return text;
    };

    it('writes JSON exactly as JSON.stringify(document, null, 2) would', async () => {
      (ExportAuditLogsUseCase as any).BATCH_SIZE = 2;
      const organizationId = await orgWithLogs(5);

      const result = await exportAuditLogsUseCase.execute({
        organizationId,
        format: 'json',
        severity: 'info',
      });

      const parsed = JSON.parse(result.data);
      expect(result.data).toBe(JSON.stringify(parsed, null, 2));
      expect(parsed.recordCount).toBe(5);
      expect(parsed.filters).toEqual({ severity: 'info' });
      expect(result.recordCount).toBe(5);
    });

    it('writes an empty JSON log list like JSON.stringify does', async () => {
      const organizationId = await orgWithLogs(0);

      const result = await exportAuditLogsUseCase.execute({
        organizationId,
        format: 'json',
      });

      expect(result.data).toBe(
        JSON.stringify(JSON.parse(result.data), null, 2),
      );
      expect(result.recordCount).toBe(0);
    });

    it('pages through logs sharing a timestamp without losing or repeating any', async () => {
      (ExportAuditLogsUseCase as any).BATCH_SIZE = 3;
      const organizationId = await orgWithLogs(7, new Date());

      const result = await exportAuditLogsUseCase.execute({
        organizationId,
        format: 'csv',
      });

      const ids = result.data
        .split('\n')
        .slice(1)
        .map((line) => line.split(',')[0]);
      expect(ids).toHaveLength(7);
      expect(new Set(ids).size).toBe(7);
      expect(result.recordCount).toBe(7);
    });

    it('streams the same response body that execute returns', async () => {
      (ExportAuditLogsUseCase as any).BATCH_SIZE = 2;
      const organizationId = await orgWithLogs(5);

      const expected = await exportAuditLogsUseCase.execute({
        organizationId,
        format: 'csv',
      });
      const auditExport = await exportAuditLogsUseCase.open({
        organizationId,
        format: 'csv',
      });
      const body = JSON.parse(await readBody(auditExport.body()));

      expect(Object.keys(body)).toEqual([
        'data',
        'hash',
        'format',
        'generatedAt',
        'recordCount',
      ]);
      expect(body).toMatchObject({
        data: expected.data,
        hash: expected.hash,
        format: 'csv',
        recordCount: 5,
      });
      expect(new Date(body.generatedAt).toISOString()).toBe(body.generatedAt);
    });

    it('controller streams the export as JSON', async () => {
      const organizationId = await orgWithLogs(3);
      const controller = module.get(ExportAuditLogsController);
      const res = Object.assign(new PassThrough(), {
        status: jest.fn(),
        setHeader: jest.fn(),
      });
      const received = readBody(res.setEncoding('utf8'));

      await controller.handle(
        organizationId,
        { format: 'json' },
        { headers: {} } as any,
        res as any,
      );

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.setHeader).toHaveBeenCalledWith(
        'Content-Type',
        'application/json; charset=utf-8',
      );
      const body = JSON.parse(await received);
      expect(body.hash).toBe(
        crypto.createHash('sha256').update(body.data).digest('hex'),
      );
      expect(JSON.parse(body.data).logs).toHaveLength(3);
      expect(body.recordCount).toBe(3);
    });

    it('releases the snapshot when the client goes away mid-export', async () => {
      (ExportAuditLogsUseCase as any).BATCH_SIZE = 1;
      const organizationId = await orgWithLogs(3);

      const auditExport = await exportAuditLogsUseCase.open({
        organizationId,
        format: 'csv',
      });
      const body = auditExport.body();
      await body.next();
      await body.return(undefined);
      await auditExport.close();

      // The connection is back in the pool: further queries still work
      await expect(
        exportAuditLogsUseCase.execute({ organizationId, format: 'csv' }),
      ).resolves.toMatchObject({ recordCount: 3 });
    });
  });

  describe('System actors', () => {
    const exportWith = async (locale?: 'pt-BR' | 'en') => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      await createAuditLog({
        data: {
          organizationId: organization.id,
          action: AuditAction.PERMANENT_DELETE,
          resourceType: AuditResourceType.TRASH,
          isSystemAction: true,
          metadata: {
            actor: { type: 'system', name: 'system:trashCleanup' },
          } as any,
        },
      });
      await createAuditLog({
        data: {
          organizationId: organization.id,
          action: AuditAction.PERMANENT_DELETE,
          resourceType: AuditResourceType.TRASH,
          isSystemAction: true,
          metadata: {
            actor: { type: 'system', name: 'Limpeza antiga gravada' },
          } as any,
        },
      });
      const result = await exportAuditLogsUseCase.execute({
        organizationId: organization.id,
        format: 'json',
        locale,
      });
      return JSON.parse(result.data).logs.map(
        (l: any) => l.metadata.actor.name,
      );
    };

    it('prints the stable code as text in the requester language', async () => {
      expect((await exportWith('en')).sort()).toEqual([
        'Automatic trash cleanup',
        'Limpeza antiga gravada',
      ]);
      expect((await exportWith()).sort()).toEqual([
        'Limpeza antiga gravada',
        'Limpeza automática da lixeira',
      ]);
    });

    it('prints a stable reason code as text and keeps an old stored reason', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      for (const reason of [
        'system:trashOlderThan30Days',
        'Mais de 30 dias na lixeira',
      ]) {
        await createAuditLog({
          data: {
            organizationId: organization.id,
            action: AuditAction.PERMANENT_DELETE,
            resourceType: AuditResourceType.TRASH,
            isSystemAction: true,
            metadata: { reason } as any,
          },
        });
      }
      const reasons = async (locale: 'pt-BR' | 'en') =>
        JSON.parse(
          (
            await exportAuditLogsUseCase.execute({
              organizationId: organization.id,
              format: 'json',
              locale,
            })
          ).data,
        )
          .logs.map((l: any) => l.metadata.reason)
          .sort();

      expect(await reasons('en')).toEqual([
        'Mais de 30 dias na lixeira',
        'More than 30 days in the trash',
      ]);
      expect(await reasons('pt-BR')).toEqual([
        'Mais de 30 dias na lixeira',
        'Mais de 30 dias na lixeira',
      ]);
    });
  });
});
