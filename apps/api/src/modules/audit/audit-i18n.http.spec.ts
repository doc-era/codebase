import { ExecutionContext, INestApplication } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { createTestModuleBuilder } from '../../../tests/utils/createTestModule';
import { createOrganization } from '../../../tests/factories/organization.factory';
import { generateUniqueOrgName } from '../../../tests/helpers/organization';
import { AllExceptionsFilter } from '../../shared/filters/all-exceptions.filter';
import { I18nService } from '../../shared/i18n/i18n.service';
import { JwtAuthGuard } from '../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../organizations/guards/organization-permissions.guard';
import { GenerateComplianceReportController } from './controllers/generate-compliance-report.controller';
import { GetAuditLogDetailsController } from './controllers/get-audit-log-details.controller';
import { ResolveSecurityAlertController } from './controllers/resolve-security-alert.controller';
import { GenerateComplianceReportUseCase } from './useCases/generate-compliance-report.useCase';
import { GetAuditLogDetailsUseCase } from './useCases/get-audit-log-details.useCase';
import { ResolveSecurityAlertUseCase } from './useCases/resolve-security-alert.useCase';

jest.setTimeout(60_000);

describe('Audit (HTTP, language)', () => {
  let module: TestingModule;
  let app: INestApplication;
  let orgId: string;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      controllers: [
        GenerateComplianceReportController,
        GetAuditLogDetailsController,
        ResolveSecurityAlertController,
      ],
      providers: [
        GenerateComplianceReportUseCase,
        GetAuditLogDetailsUseCase,
        ResolveSecurityAlertUseCase,
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (ctx: ExecutionContext) => {
          const req = ctx.switchToHttp().getRequest();
          req.user = { id: 'user-1' };
          req.organizationMember = { id: randomUUID() };
          return true;
        },
      })
      .overrideGuard(OrganizationPermissionsGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    app.useGlobalFilters(
      new AllExceptionsFilter(
        { log: jest.fn() } as any,
        { memberId: jest.fn() } as any,
        module.get(I18nService),
      ),
    );
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await app.init();
    orgId = (
      await createOrganization({ data: { name: generateUniqueOrgName() } })
    ).id;
  });

  afterAll(async () => {
    await app.close();
    await module.close();
  });

  const body = {
    standard: 'iso27001',
    dateFrom: '2026-01-01T00:00:00.000Z',
    dateTo: '2026-12-31T00:00:00.000Z',
  };

  it('writes the compliance report in the requester language, control IDs unchanged', async () => {
    const en = await request(app.getHttpServer())
      .post(`/organizations/${orgId}/audit/compliance/reports`)
      .set('Accept-Language', 'en')
      .send(body);
    expect(en.status).toBe(200);
    expect(en.body.sections.map((s: any) => s.title)).toEqual([
      'A.9.4 - System and Application Access Control',
      'A.12.4 - Logging and Monitoring',
      'A.16.1 - Information Security Incident Management',
      'A.9.2 - User Access Management',
    ]);

    const pt = await request(app.getHttpServer())
      .post(`/organizations/${orgId}/audit/compliance/reports`)
      .send(body);
    expect(pt.status).toBe(200);
    expect(pt.body.sections[0].title).toBe(
      'A.9.4 - Controle de Acesso ao Sistema e Aplicações',
    );
  });

  it.each([
    ['pt-BR', 'Log de auditoria não encontrado'],
    ['en', 'Audit log not found'],
  ])(
    'answers an unknown log in %s with 404 and a code',
    async (lang, message) => {
      const res = await request(app.getHttpServer())
        .get(`/organizations/${orgId}/audit/logs/${randomUUID()}`)
        .set('Accept-Language', lang);
      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({
        message,
        code: 'errors.audit.logNotFound',
      });
    },
  );

  it.each([
    ['pt-BR', 'Alerta de segurança não encontrado'],
    ['en', 'Security alert not found'],
  ])(
    'answers an unknown alert in %s with 404 and a code',
    async (lang, message) => {
      const res = await request(app.getHttpServer())
        .patch(
          `/organizations/${orgId}/audit/security-alerts/${randomUUID()}/resolve`,
        )
        .set('Accept-Language', lang)
        .send({ resolutionNotes: 'checked it' });
      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({
        message,
        code: 'errors.audit.alertNotFound',
      });
    },
  );
});
