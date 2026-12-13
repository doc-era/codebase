import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { GenerateComplianceReportUseCase } from './generate-compliance-report.useCase';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createUser } from '../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../tests/factories/organizationMember.factory';
import { createAuditLog } from '../../../../tests/factories/audit-log.factory';
import { createSecurityAlert } from '../../../../tests/factories/security-alert.factory';
import { generateUniqueEmail } from '../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';
import { subDays, subHours } from 'date-fns';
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

  describe('Counts', () => {
    let organizationId: string;
    let logTimes: Date[];
    const now = new Date();
    const period = { dateFrom: subDays(now, 30), dateTo: now };

    beforeAll(async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      organizationId = organization.id;
      const ana = await createUser({
        data: {
          email: generateUniqueEmail('ana'),
          firstName: 'Ana',
          lastName: 'Souza',
        },
      });
      const bruno = await createUser({
        data: {
          email: generateUniqueEmail('bruno'),
          firstName: 'Bruno',
          lastName: 'Lima',
        },
      });
      const anaMember = await createOrganizationMember({
        data: { organizationId, userId: ana.id },
      });
      const brunoMember = await createOrganizationMember({
        data: { organizationId, userId: bruno.id },
      });
      const asAna = { userId: ana.id, memberId: anaMember.id };
      const asBruno = { userId: bruno.id, memberId: brunoMember.id };

      const logs = [
        { ...asAna, action: AuditAction.VIEW, severity: 'critical' as const },
        { ...asBruno, action: AuditAction.VIEW },
        { action: AuditAction.DOWNLOAD }, // system, no user
        { ...asAna, action: AuditAction.EDIT },
        { ...asAna, action: AuditAction.DELETE, severity: 'critical' as const },
        {
          ...asAna,
          action: AuditAction.UPDATE_PERMISSIONS,
          metadata: { before: { role: 'viewer' }, after: { role: 'admin' } },
        },
        { ...asBruno, action: AuditAction.SHARE },
      ];
      // Newest first, a few hours apart
      logTimes = logs.map((_, i) => subHours(now, 1 + i * 5));
      for (const [i, log] of logs.entries()) {
        await createAuditLog({
          data: {
            organizationId,
            resourceType: AuditResourceType.DOCUMENT,
            createdAt: logTimes[i],
            ...log,
          },
        });
      }
      // Outside the period: not counted
      await createAuditLog({
        data: {
          organizationId,
          ...asAna,
          action: AuditAction.VIEW,
          createdAt: subDays(now, 60),
        },
      });
    });

    const section = (result: any, title: string) =>
      result.sections.find((s: any) => s.title.startsWith(title)).data;

    it('counts LGPD operations and lists access logs newest first', async () => {
      const result = await generateComplianceReportUseCase.execute({
        organizationId,
        standard: 'lgpd',
        ...period,
      });

      expect(result.summary).toMatchObject({
        totalActions: 7,
        criticalActions: 2,
      });
      expect(section(result, 'Registro de Operações')).toEqual({
        totalOperations: 7,
        accessOperations: 5,
        dataModifications: 1,
        dataDeletions: 1,
      });
      expect(section(result, 'Conformidade')).toEqual({
        accessRequests: 2,
        modificationRequests: 1,
        deletionRequests: 1,
      });
      const access = section(result, 'Acessos a Dados').logs;
      expect(access.map((l: any) => [l.action, l.performedBy])).toEqual([
        ['view', 'Ana Souza'],
        ['view', 'Bruno Lima'],
        ['download', 'Sistema'],
        ['edit', 'Ana Souza'],
        ['delete', 'Ana Souza'],
      ]);
    });

    it('counts ISO 27001 access, users, hours and privilege changes', async () => {
      const result = await generateComplianceReportUseCase.execute({
        organizationId,
        standard: 'iso27001',
        ...period,
      });

      const expectedByHour: Record<number, number> = {};
      for (let h = 0; h < 24; h++) expectedByHour[h] = 0;
      for (const i of [0, 1, 2]) expectedByHour[logTimes[i].getHours()]++;

      expect(section(result, 'A.9.4')).toEqual({
        totalAccessAttempts: 3,
        uniqueUsers: 3, // Ana, Bruno and "no user"
        accessByHour: expectedByHour,
      });
      expect(section(result, 'A.12.4')).toMatchObject({
        totalEventsLogged: 7,
        criticalEvents: 2,
      });
      const privileges = section(result, 'A.9.2');
      expect(privileges.privilegeChanges).toBe(1);
      expect(privileges.changes).toEqual([
        {
          timestamp: logTimes[5],
          performedBy: 'Ana Souza',
          targetResource: 'document',
          before: { role: 'viewer' },
          after: { role: 'admin' },
        },
      ]);
    });

    it('counts SOC 2 events', async () => {
      const result = await generateComplianceReportUseCase.execute({
        organizationId,
        standard: 'soc2',
        ...period,
      });

      expect(section(result, 'CC6.1').totalAccessEvents).toBe(7);
      expect(section(result, 'CC7.2')).toMatchObject({
        monitoredActions: 7,
        criticalActionsMonitored: 2,
      });
    });
  });

  describe('Report language', () => {
    let organizationId: string;
    const now = new Date();
    const period = { dateFrom: subDays(now, 30), dateTo: now };
    const titles = (result: { sections: { title: string }[] }) =>
      result.sections.map((s) => s.title);

    beforeAll(async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      organizationId = organization.id;
      const alert = {
        organizationId,
        alertType: 'mass_download' as const,
        severity: 'high' as const,
        description: 'Usuário realizou 60 downloads em 5 minutos',
        descriptionKey: 'audit.alerts.massDownload',
        descriptionParams: { count: 60, minutes: 5 },
        createdAt: subHours(now, 1),
      };
      await createSecurityAlert({ data: alert });
      await createSecurityAlert({
        data: {
          ...alert,
          description: 'Alerta antigo sem chave',
          descriptionKey: null,
          descriptionParams: null,
        },
      });
    });

    it("keeps today's Portuguese titles by default", async () => {
      const lgpd = await generateComplianceReportUseCase.execute({
        organizationId,
        standard: 'lgpd',
        ...period,
      });
      expect(titles(lgpd)).toEqual([
        'Registro de Operações com Dados Pessoais (Art. 37 LGPD)',
        'Acessos a Dados de Titular Específico',
        'Incidentes de Segurança',
        'Conformidade com Direitos dos Titulares',
      ]);
      const iso = await generateComplianceReportUseCase.execute({
        organizationId,
        standard: 'iso27001',
        ...period,
        locale: 'pt-BR',
      });
      expect(titles(iso)).toEqual([
        'A.9.4 - Controle de Acesso ao Sistema e Aplicações',
        'A.12.4 - Registro e Monitoramento',
        'A.16.1 - Gestão de Incidentes de Segurança',
        'A.9.2 - Gerenciamento de Acesso de Usuário',
      ]);
    });

    it('writes the LGPD report in English and keeps the legal reference', async () => {
      const result = await generateComplianceReportUseCase.execute({
        organizationId,
        standard: 'lgpd',
        ...period,
        locale: 'en',
      });
      expect(titles(result)).toEqual([
        'Record of Personal Data Processing Operations (Art. 37 LGPD)',
        "Access to a Specific Data Subject's Data",
        'Security Incidents',
        'Compliance with Data Subject Rights',
      ]);
      expect(result.sections[0].content).toMatch(/^This report documents/);
    });

    it('writes the ISO 27001 report in English with the control IDs unchanged', async () => {
      const result = await generateComplianceReportUseCase.execute({
        organizationId,
        standard: 'iso27001',
        ...period,
        locale: 'en',
      });
      expect(titles(result)).toEqual([
        'A.9.4 - System and Application Access Control',
        'A.12.4 - Logging and Monitoring',
        'A.16.1 - Information Security Incident Management',
        'A.9.2 - User Access Management',
      ]);
    });

    it('keeps the SOC 2 control IDs in English', async () => {
      const result = await generateComplianceReportUseCase.execute({
        organizationId,
        standard: 'soc2',
        ...period,
        locale: 'en',
      });
      expect(titles(result).map((t) => t.split(' ')[0])).toEqual([
        'CC6.1',
        'CC7.2',
        'CC7.3',
        'CC6.6',
      ]);
    });

    it('renders each alert in the report language, and old rows as stored', async () => {
      const descriptions = async (locale: 'pt-BR' | 'en') => {
        const result = await generateComplianceReportUseCase.execute({
          organizationId,
          standard: 'lgpd',
          ...period,
          locale,
        });
        return result.sections[2].data.alerts
          .map((a: { description: string }) => a.description)
          .sort();
      };
      expect(await descriptions('en')).toEqual([
        'Alerta antigo sem chave',
        'User made 60 downloads in 5 minutes',
      ]);
      expect(await descriptions('pt-BR')).toEqual([
        'Alerta antigo sem chave',
        'Usuário realizou 60 downloads em 5 minutos',
      ]);
    });
  });
});
