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
import { CreateDateNotificationDto } from '../../dto/create-date-notification.dto';
import { UpdateDateNotificationDto } from '../../dto/update-date-notification.dto';
import { ListSuggestedDatesDto } from '../../dto/list-suggested-dates.dto';
import { ResolveDocumentDateDto } from '../../dto/resolve-document-date.dto';
import { RejectSuggestedDateDto } from '../../dto/reject-suggested-date.dto';
import { AcceptSuggestedDateDto } from '../../dto/accept-suggested-date.dto';
import { RejectSuggestedDateUseCase } from '../suggested-dates/reject-suggested-date.useCase';
import { ListDocumentDatesUseCase } from './list-document-dates.useCase';

jest.setTimeout(60_000);

let orgId = '';

@Controller('test-dates')
class TestDatesController {
  constructor(
    private readonly reject: RejectSuggestedDateUseCase,
    private readonly list: ListDocumentDatesUseCase,
  ) {}

  @Post('reject')
  rejectOne() {
    return this.reject.execute({
      suggestedDateId: randomUUID(),
      organizationId: orgId,
    });
  }

  @Post('list')
  listDates() {
    return this.list.execute({
      documentId: randomUUID(),
      organizationId: orgId,
    } as any);
  }

  @Post('create-notification')
  create(@Body() dto: CreateDateNotificationDto) {
    return dto;
  }
  @Post('update-notification')
  update(@Body() dto: UpdateDateNotificationDto) {
    return dto;
  }
  @Post('resolve')
  resolve(@Body() dto: ResolveDocumentDateDto) {
    return dto;
  }
  @Post('accept')
  accept(@Body() dto: AcceptSuggestedDateDto) {
    return dto;
  }
  @Post('reject-dto')
  rejectDto(@Body() dto: RejectSuggestedDateDto) {
    return dto;
  }
  @Post('suggested')
  suggested(@Query() dto: ListSuggestedDatesDto) {
    return dto;
  }
}

describe('Dates errors (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      controllers: [TestDatesController],
      providers: [RejectSuggestedDateUseCase, ListDocumentDatesUseCase],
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

  const post = (path: string, body: object, language?: string) => {
    const req = request(app.getHttpServer()).post(path);
    if (language) req.set('Accept-Language', language);
    return req.send(body);
  };

  it('answers a missing suggested date with status, code and language', async () => {
    const en = await post('/test-dates/reject', {}, 'en');
    expect(en.status).toBe(404);
    expect(en.body.code).toBe('errors.dates.suggestedNotFound');
    expect(en.body.message).toMatch(/^Suggested date .* not found\.?$/);

    const pt = await post('/test-dates/reject', {});
    expect(pt.status).toBe(404);
    expect(pt.body.message).toMatch(/^Data sugerida .* não encontrada$/);
  });

  it('answers a missing document in the request language', async () => {
    const en = await post('/test-dates/list', {}, 'en');
    expect(en.status).toBe(404);
    expect(en.body.code).toBe('errors.documents.notFound');
    const pt = await post('/test-dates/list', {});
    expect(pt.body.message).toBe('Documento não encontrado');
  });

  const message = async (path: string, body: object, language = 'en') =>
    (await post(path, body, language)).body.message;

  it('translates the notification DTO errors', async () => {
    expect(
      await message('/test-dates/create-notification', {
        notificationValue: 0,
        notificationUnit: 'days',
      }),
    ).toBe('Notification value must be at least 1');
    expect(
      await message('/test-dates/create-notification', {
        notificationValue: 1,
        notificationUnit: 'weeks',
      }),
    ).toBe('Notification unit must be "hours", "days" or "months"');
    expect(
      await message('/test-dates/update-notification', {
        notificationValue: 1.5,
      }),
    ).toBe('Notification value must be an integer');
    expect(
      await message(
        '/test-dates/create-notification',
        { notificationValue: 1, notificationUnit: 'weeks' },
        'pt-BR',
      ),
    ).toBe('Unidade de notificação deve ser "hours", "days" ou "months"');
  });

  it('translates the resolve, accept and reject DTO errors', async () => {
    expect(await message('/test-dates/resolve', { resolved: 'x' })).toBe(
      'Resolved must be a boolean',
    );
    expect(
      await message('/test-dates/resolve', {
        resolved: true,
        resolutionNotes: 'y'.repeat(1001),
      }),
    ).toBe('Resolution notes must be at most 1000 characters');
    expect(
      await message('/test-dates/accept', { customLabel: 'z'.repeat(256) }),
    ).toBe('Custom label must be at most 255 characters');
    expect(
      await message('/test-dates/reject-dto', { reason: 'r'.repeat(501) }),
    ).toBe('Reason must be at most 500 characters');
    const status = await request(app.getHttpServer())
      .post('/test-dates/suggested?status=nope')
      .set('Accept-Language', 'en');
    expect(status.body.message).toBe('Status must be a valid value');
  });
});
