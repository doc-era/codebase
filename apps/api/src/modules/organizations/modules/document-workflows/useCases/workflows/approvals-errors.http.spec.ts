import {
  Body,
  Controller,
  INestApplication,
  Post,
  Query,
} from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createAppValidationPipe } from '../../../../../../shared/i18n/validation-exception.factory';
import { AllExceptionsFilter } from '../../../../../../shared/filters/all-exceptions.filter';
import { I18nService } from '../../../../../../shared/i18n/i18n.service';
import { ApproveStepDto } from '../../dto/workflows/approve-step.dto';
import { RejectStepDto } from '../../dto/workflows/reject-step.dto';
import { InitiateApprovalWorkflowDto } from '../../dto/workflows/initiate-approval-workflow.dto';
import { ListWorkflowsQueryDto } from '../../dto/workflows/list-workflows-query.dto';
import { ApproveStepUseCase } from '../actions/approve-step.useCase';
import { ApprovalStepCompletedPublisher } from '../../events/approvalStepCompleted.publisher';
import { ApprovalWorkflowCompletedPublisher } from '../../events/approvalWorkflowCompleted.publisher';

jest.setTimeout(60_000);

let orgId = '';

@Controller('test-approvals')
class TestApprovalsController {
  constructor(private readonly approve: ApproveStepUseCase) {}

  @Post('approve-step')
  approveStep() {
    return this.approve.execute({
      workflowId: randomUUID(),
      stepId: randomUUID(),
      memberId: randomUUID(),
      organizationId: orgId,
    });
  }
  @Post('approve')
  approveDto(@Body() dto: ApproveStepDto) {
    return dto;
  }
  @Post('reject')
  reject(@Body() dto: RejectStepDto) {
    return dto;
  }
  @Post('initiate')
  initiate(@Body() dto: InitiateApprovalWorkflowDto) {
    return dto;
  }
  @Post('list')
  list(@Query() dto: ListWorkflowsQueryDto) {
    return dto;
  }
}

describe('Approvals errors (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      controllers: [TestApprovalsController],
      providers: [
        ApproveStepUseCase,
        { provide: ApprovalStepCompletedPublisher, useValue: {} },
        { provide: ApprovalWorkflowCompletedPublisher, useValue: {} },
      ],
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
  const message = async (path: string, body: object, language = 'en') =>
    (await send(path, body, language)).body.message;
  const queryMessage = async (query: string, language = 'en') =>
    (await send('/test-approvals/list', {}, language, query)).body.message;

  it('answers a missing workflow with status, code and language', async () => {
    const en = await send('/test-approvals/approve-step', {}, 'en');
    expect(en.status).toBe(404);
    expect(en.body.code).toBe('errors.workflows.notFound');
    expect(en.body.message).toBe('Approval workflow not found.');
    const pt = await send('/test-approvals/approve-step', {});
    expect(pt.body.message).toBe('Workflow de aprovação não encontrado');
  });

  it('translates the approve and reject DTO errors', async () => {
    expect(
      await message('/test-approvals/approve', { comment: 'x'.repeat(5001) }),
    ).toBe('Comment must be at most 5000 characters');
    expect(await message('/test-approvals/reject', { comment: '' })).toBe(
      'A comment is required when rejecting',
    );
    expect(
      await message('/test-approvals/reject', { comment: '' }, 'pt-BR'),
    ).toBe('O comentário é obrigatório para rejeições');
  });

  it('translates the initiate workflow DTO errors', async () => {
    expect(
      await message('/test-approvals/initiate', {
        policyId: 'nope',
        documentVersionId: randomUUID(),
      }),
    ).toBe('Workflow ID must be a valid UUID');
    expect(
      await message('/test-approvals/initiate', {
        policyId: randomUUID(),
        documentVersionId: 'nope',
      }),
    ).toBe('Document version ID must be a valid UUID');
  });

  it('translates the list workflows query errors', async () => {
    expect(await queryMessage('?page=0')).toBe('Page must be at least 1');
    expect(await queryMessage('?limit=101')).toBe('Limit must be at most 100');
    expect(await queryMessage('?limit=101', 'pt-BR')).toBe(
      'Limite deve ser no máximo 100',
    );
  });
});
