import {
  Body,
  Controller,
  Delete,
  INestApplication,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createOrganizationRole } from '../../../../../../../tests/factories/organization-role.factory';
import { createAppValidationPipe } from '../../../../../../shared/i18n/validation-exception.factory';
import { AllExceptionsFilter } from '../../../../../../shared/filters/all-exceptions.filter';
import { I18nService } from '../../../../../../shared/i18n/i18n.service';
import { requestLocale } from '../../../../../../shared/i18n/request-locale';
import { CreateApprovalPolicyDto } from '../../dto/policies/create-approval-policy.dto';
import { UpdateApprovalPolicyDto } from '../../dto/policies/update-approval-policy.dto';
import { UpdateApprovalPolicyStepsDto } from '../../dto/policies/update-approval-policy-steps.dto';
import { ListApprovalPoliciesQueryDto } from '../../dto/policies/list-approval-policies-query.dto';
import { AssignRolesDto } from '../../dto/roles/assign-roles.dto';
import { CreateRoleDto } from '../../dto/roles/create-role.dto';
import { UpdateRoleDto } from '../../dto/roles/update-role.dto';
import { DeleteRoleUseCase } from '../roles/delete-role.useCase';

jest.setTimeout(60_000);

let orgId = '';

@Controller('test-policies')
class TestPoliciesController {
  constructor(private readonly deleteRole: DeleteRoleUseCase) {}

  @Delete('roles/:roleId')
  remove(@Param('roleId') roleId: string, @Req() req: any) {
    return this.deleteRole.execute({
      organizationId: orgId,
      roleId,
      locale: requestLocale(req),
    });
  }
  @Post('create')
  create(@Body() dto: CreateApprovalPolicyDto) {
    return dto;
  }
  @Post('update')
  update(@Body() dto: UpdateApprovalPolicyDto) {
    return dto;
  }
  @Post('steps')
  steps(@Body() dto: UpdateApprovalPolicyStepsDto) {
    return dto;
  }
  @Post('list')
  list(@Query() dto: ListApprovalPoliciesQueryDto) {
    return dto;
  }
  @Post('assign')
  assign(@Body() dto: AssignRolesDto) {
    return dto;
  }
  @Post('create-role')
  createRole(@Body() dto: CreateRoleDto) {
    return dto;
  }
  @Post('update-role')
  updateRole(@Body() dto: UpdateRoleDto) {
    return dto;
  }
}

describe('Policies and roles (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      controllers: [TestPoliciesController],
      providers: [DeleteRoleUseCase],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(createAppValidationPipe());
    app.useGlobalFilters(
      new AllExceptionsFilter(
        { log: jest.fn() } as any,
        { memberId: jest.fn() } as any,
        module.get(I18nService),
      ),
    );
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await app.init();
    orgId = (await createOrganization({})).id;
  });

  afterAll(async () => {
    await app.close();
    await module.close();
  });

  const send = (path: string, body: object, language?: string, query = '') => {
    const req = request(app.getHttpServer()).post(path + query);
    if (language) req.set('Accept-Language', language);
    return req.send(body);
  };
  const messages = async (path: string, body: object, language = 'en') => {
    const res = await send(path, body, language);
    return Array.isArray(res.body.message)
      ? res.body.message
      : [res.body.message];
  };

  it('answers a missing role with status, code and language', async () => {
    const en = await request(app.getHttpServer())
      .delete(`/test-policies/roles/${randomUUID()}`)
      .set('Accept-Language', 'en');
    expect(en.status).toBe(404);
    expect(en.body.code).toBe('errors.workflows.roleNotFound');
    expect(en.body.message).toBe('Role not found.');
    const pt = await request(app.getHttpServer()).delete(
      `/test-policies/roles/${randomUUID()}`,
    );
    expect(pt.body.message).toBe('Cargo não encontrado');
  });

  it('returns the success message in the request language', async () => {
    const role = await createOrganizationRole({
      data: { organizationId: orgId, name: 'Temporary', isSystemRole: false },
    });
    const res = await request(app.getHttpServer())
      .delete(`/test-policies/roles/${role.id}`)
      .set('Accept-Language', 'en');
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Role deleted successfully.');
  });

  const step = {
    stepName: 'Legal',
    approverRoleIds: [randomUUID()],
    isRequired: true,
  };
  const policy = { name: 'Contracts', steps: [step] };

  it('translates the create policy DTO errors', async () => {
    const cases: Array<[object, string]> = [
      [{ ...policy, name: '' }, 'Workflow name is required'],
      [
        { ...policy, triggerType: 'nope' },
        'Trigger type must be a valid value',
      ],
      [{ ...policy, documentTypeIds: ['x'] }, 'Invalid document type IDs'],
      [{ ...policy, steps: [] }, 'At least one step is required'],
      [
        { ...policy, steps: [{ ...step, stepName: '' }] },
        'Step name is required',
      ],
      [
        { ...policy, steps: [{ ...step, approverRoleIds: [] }] },
        'At least one approver role is required',
      ],
      [
        { ...policy, steps: [{ ...step, slaHours: 'a' }] },
        'SLA deadline must be a number',
      ],
    ];
    for (const [body, expected] of cases) {
      expect(await messages('/test-policies/create', body)).toContain(expected);
    }
    expect(
      await messages(
        '/test-policies/create',
        { ...policy, steps: [] },
        'pt-BR',
      ),
    ).toContain('É necessário pelo menos uma etapa');
  });

  it('translates the step errors of a policy', async () => {
    expect(
      await messages('/test-policies/steps', {
        steps: [{ ...step, stepName: '' }],
      }),
    ).toContain('Step name is required');
    expect(
      await messages('/test-policies/steps', {
        steps: [{ ...step, approverRoleIds: [] }],
      }),
    ).toContain('At least one approver role is required');
  });

  it('translates the update and list policy errors', async () => {
    expect(
      await messages('/test-policies/update', { isActive: 'x' }),
    ).toContain('isActive must be a boolean');
    const res = await send('/test-policies/list', {}, 'en', '?page=0');
    expect(res.body.message).toBe('Page must be at least 1');
  });

  it('translates the role DTO errors', async () => {
    expect(await messages('/test-policies/assign', { roleIds: [] })).toContain(
      'At least one role is required',
    );
    expect(
      await messages('/test-policies/create-role', { name: '' }),
    ).toContain('Role name is required');
    expect(
      await messages('/test-policies/update-role', { name: 'x'.repeat(256) }),
    ).toContain('Role name must be at most 255 characters');
    expect(
      await messages('/test-policies/create-role', { name: '' }, 'pt-BR'),
    ).toContain('Nome do cargo é obrigatório');
  });
});
