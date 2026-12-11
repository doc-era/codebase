import {
  Body,
  Controller,
  INestApplication,
  Post,
  Query,
} from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { createTestModuleBuilder } from '../../../../../tests/utils/createTestModule';
import { createAppValidationPipe } from '../../../../shared/i18n/validation-exception.factory';
import { AllExceptionsFilter } from '../../../../shared/filters/all-exceptions.filter';
import { I18nService } from '../../../../shared/i18n/i18n.service';
import { CreateNotificationDto } from './dto/create-notification.dto';
import { ListNotificationsDto } from './dto/list-notifications.dto';
import { MarkAsReadDto } from './dto/mark-as-read.dto';

jest.setTimeout(60_000);

@Controller('test-notifications')
class TestNotificationsController {
  @Post('create')
  create(@Body() dto: CreateNotificationDto) {
    return dto;
  }
  @Post('list')
  list(@Query() dto: ListNotificationsDto) {
    return dto;
  }
  @Post('mark')
  mark(@Body() dto: MarkAsReadDto) {
    return dto;
  }
}

describe('Notifications DTO errors (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      controllers: [TestNotificationsController],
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
  });

  afterAll(async () => {
    await app.close();
    await module.close();
  });

  const send = (path: string, body: object, language = 'en', query = '') =>
    request(app.getHttpServer())
      .post(path + query)
      .set('Accept-Language', language)
      .send(body);

  it('answers an invalid create body with the key and the language', async () => {
    const res = await send('/test-notifications/create', {
      type: 'nope',
      title: '',
      description: 'x',
      targetMemberId: 'bad',
    });
    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual(
      expect.arrayContaining([
        'Invalid notification type',
        'Title is required',
        'targetMemberId must be a valid UUID',
      ]),
    );
    const pt = await send(
      '/test-notifications/create',
      { type: 'nope', title: 'x', description: 'x', targetMemberId: 'bad' },
      'pt-BR',
    );
    expect(pt.body.errors).toEqual(
      expect.arrayContaining(['Tipo de notificação inválido']),
    );
  });

  it('translates the list query and mark-as-read errors', async () => {
    const list = await send('/test-notifications/list', {}, 'en', '?page=0');
    expect(list.body.message).toBe('Page must be greater than or equal to 1');
    const ptList = await send(
      '/test-notifications/list',
      {},
      'pt-BR',
      '?page=0',
    );
    expect(ptList.body.message).toBe('A página deve ser maior ou igual a 1');
    const mark = await send('/test-notifications/mark', {
      notificationIds: ['nope'],
    });
    expect(mark.body.message).toBe('Each notificationId must be a valid UUID');
  });
});
