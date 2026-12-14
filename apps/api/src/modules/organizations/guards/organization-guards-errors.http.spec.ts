import {
  CanActivate,
  Controller,
  ExecutionContext,
  Get,
  INestApplication,
  UseGuards,
} from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createUser } from '../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../tests/factories/organizationMember.factory';
import { AllExceptionsFilter } from '../../../shared/filters/all-exceptions.filter';
import { I18nService } from '../../../shared/i18n/i18n.service';
import { RequireOrgPermission } from '../decorators/require-org-permission.decorator';
import { OrganizationPermissionsGuard } from './organization-permissions.guard';
import { OwnMemberGuard } from './own-member.guard';
import { WorkflowsProductGuard } from './workflows-product.guard';
import { CheckWorkflowsProductActiveUseCase } from '../modules/products/useCases/check-workflows-product-active.useCase';

jest.setTimeout(60_000);

const USER_HEADER = 'x-test-user-id';
const fakeAuth: CanActivate = {
  canActivate: (context: ExecutionContext) => {
    const req = context.switchToHttp().getRequest();
    const userId = req.headers[USER_HEADER];
    if (userId) req.user = { id: userId };
    return true;
  },
};

@Controller('organizations/:orgId/guard-probe')
@UseGuards(fakeAuth, OrganizationPermissionsGuard)
class GuardProbeController {
  @Get('needs-permission')
  @RequireOrgPermission('documents.view')
  needsPermission() {
    return { ok: true };
  }

  @Get('members/:memberId')
  @UseGuards(OwnMemberGuard)
  own() {
    return { ok: true };
  }

  @Get('workflows')
  @UseGuards(WorkflowsProductGuard)
  workflows() {
    return { ok: true };
  }
}

@Controller('guard-probe-no-org')
@UseGuards(fakeAuth, OrganizationPermissionsGuard)
class NoOrgProbeController {
  @Get()
  noOrg() {
    return { ok: true };
  }
}

describe('Organization guards errors (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;
  const workflowsActive = { execute: jest.fn() };

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      controllers: [GuardProbeController, NoOrgProbeController],
      providers: [
        OrganizationPermissionsGuard,
        OwnMemberGuard,
        WorkflowsProductGuard,
        {
          provide: CheckWorkflowsProductActiveUseCase,
          useValue: workflowsActive,
        },
      ],
    }).compile();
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
  });

  afterAll(async () => {
    await app.close();
    await module.close();
  });

  const member = async () => {
    const org = await createOrganization({});
    const user = await createUser();
    const m = await createOrganizationMember({
      data: {
        organizationId: org.id,
        userId: user.id,
        isActive: true,
        joinedAt: new Date(),
      },
    });
    return { org, user, member: m };
  };

  const get = (path: string, userId?: string, language?: string) => {
    const req = request(app.getHttpServer()).get(path);
    if (userId) req.set(USER_HEADER, userId);
    if (language) req.set('Accept-Language', language);
    return req;
  };

  it('403 insufficient permission, in the request language', async () => {
    const { org, user } = await member();
    const path = `/organizations/${org.id}/guard-probe/needs-permission`;

    const en = await get(path, user.id, 'en');
    expect(en.status).toBe(403);
    expect(en.body.code).toBe('errors.organizations.insufficientPermission');
    expect(en.body.message).toBe(
      'You do not have permission to perform this action.',
    );

    const pt = await get(path, user.id);
    expect(pt.status).toBe(403);
    expect(pt.body.message).toBe('Permissão insuficiente para esta ação');
  });

  it('404 when the user is not an active member', async () => {
    const org = await createOrganization({});
    const stranger = await createUser();
    const res = await get(
      `/organizations/${org.id}/guard-probe/needs-permission`,
      stranger.id,
      'en',
    );
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('errors.organizations.notMember');
    expect(res.body.message).toBe(
      'You are not a member of this organization, or your membership is inactive.',
    );
  });

  it('403 when there is no authenticated user', async () => {
    const org = await createOrganization({});
    const res = await get(
      `/organizations/${org.id}/guard-probe/needs-permission`,
      undefined,
      'en',
    );
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('errors.organizations.notAuthenticated');
    expect(res.body.message).toBe('User not authenticated.');
  });

  it('403 when the route has no organization id', async () => {
    const user = await createUser();
    const res = await get('/guard-probe-no-org', user.id, 'en');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('errors.organizations.orgIdMissing');
    expect(res.body.message).toBe('Organization ID not provided.');
  });

  it('403 when the member opens another member id', async () => {
    const { org, user } = await member();
    const res = await get(
      `/organizations/${org.id}/guard-probe/members/${randomUUID()}`,
      user.id,
      'en',
    );
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('errors.organizations.ownMemberOnly');
    expect(res.body.message).toBe('You can only access your own member data.');
    const pt = await get(
      `/organizations/${org.id}/guard-probe/members/${randomUUID()}`,
      user.id,
    );
    expect(pt.body.message).toBe(
      'Você só pode acessar os seus próprios dados de membro',
    );
  });

  it('403 when the workflows product is not active', async () => {
    const { org, user } = await member();
    workflowsActive.execute.mockResolvedValue(false);
    const path = `/organizations/${org.id}/guard-probe/workflows`;
    const en = await get(path, user.id, 'en');
    expect(en.status).toBe(403);
    expect(en.body.code).toBe('errors.organizations.workflowsProductInactive');
    expect(en.body.message).toContain('Approval Workflows');
    const pt = await get(path, user.id);
    expect(pt.body.message).toBe(
      'O produto Workflows de Aprovação não está ativo para esta organização. Entre em contato com o suporte para habilitar este recurso.',
    );
    workflowsActive.execute.mockResolvedValue(true);
    expect((await get(path, user.id)).status).toBe(200);
  });
});
