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
import { AllExceptionsFilter } from '../../../../shared/filters/all-exceptions.filter';
import { I18nService } from '../../../../shared/i18n/i18n.service';
import { createAppValidationPipe } from '../../../../shared/i18n/validation-exception.factory';
import { LinkDocumentDto } from './controllers/link-document-to-customer.controller';
import { InviteCustomerToPortalDto } from './dto/invite-customer-to-portal.dto';
import { CreateCustomerTaskDto } from './dto/portal/create-customer-task.dto';
import { ListCustomerTasksQueryDto } from './dto/portal/create-customer-task.dto';
import {
  CreateDocumentRequestDto,
  ListDocumentRequestsQueryDto,
} from './dto/portal/create-document-request.dto';
import { RejectDocumentRequestDto } from './dto/portal/reject-document-request.dto';
import { UpdateCustomerTaskDto } from './dto/portal/update-customer-task.dto';
import { ShareCustomerDocumentDto } from './dto/share-customer-document.dto';

jest.setTimeout(60_000);

@Controller('portal-dto-probe')
class PortalDtoProbeController {
  @Post('task')
  task(@Body() dto: CreateCustomerTaskDto) {
    return dto;
  }

  @Post('task-update')
  taskUpdate(@Body() dto: UpdateCustomerTaskDto) {
    return dto;
  }

  @Post('task-list')
  taskList(@Query() dto: ListCustomerTasksQueryDto) {
    return dto;
  }

  @Post('request')
  requestCreate(@Body() dto: CreateDocumentRequestDto) {
    return dto;
  }

  @Post('request-list')
  requestList(@Query() dto: ListDocumentRequestsQueryDto) {
    return dto;
  }

  @Post('reject')
  reject(@Body() dto: RejectDocumentRequestDto) {
    return dto;
  }

  @Post('invite')
  invite(@Body() dto: InviteCustomerToPortalDto) {
    return dto;
  }

  @Post('share')
  share(@Body() dto: ShareCustomerDocumentDto) {
    return dto;
  }

  @Post('link')
  link(@Body() dto: LinkDocumentDto) {
    return dto;
  }
}

describe('Customer detail DTO messages (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      controllers: [PortalDtoProbeController],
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

  const send = async (
    path: string,
    body: object,
    language: 'en' | 'pt-BR',
  ): Promise<string[]> => {
    const res = await request(app.getHttpServer())
      .post(`/portal-dto-probe/${path}`)
      .set('Accept-Language', language)
      .send(body);
    expect(res.status).toBe(400);
    return res.body.errors;
  };

  const sendQuery = async (
    path: string,
    query: string,
    language: 'en' | 'pt-BR',
  ): Promise<string[]> => {
    const res = await request(app.getHttpServer())
      .post(`/portal-dto-probe/${path}?${query}`)
      .set('Accept-Language', language);
    expect(res.status).toBe(400);
    return res.body.errors;
  };

  it('task create/update/list', async () => {
    const bad = {
      title: '',
      description: 5,
      dueDate: 'x',
      recurrence: 'weekly',
      documentId: 'nope',
    };
    expect(await send('task', bad, 'en')).toEqual(
      expect.arrayContaining([
        'Title cannot be empty',
        'Description must be text',
        'Due date must be in YYYY-MM-DD format',
        'Invalid recurrence',
        'Invalid document',
      ]),
    );
    expect(await send('task', bad, 'pt-BR')).toEqual(
      expect.arrayContaining([
        'Título não pode ser vazio',
        'Descrição deve ser um texto',
        'Prazo deve estar no formato AAAA-MM-DD',
        'Recorrência inválida',
        'Documento inválido',
      ]),
    );
    expect(
      await send('task', { title: 'x'.repeat(201), dueDate: 'x' }, 'en'),
    ).toEqual(expect.arrayContaining(['Title must be at most 200 characters']));
    expect(
      await send('task-update', { title: '', dueDate: 'x' }, 'en'),
    ).toEqual(
      expect.arrayContaining([
        'Title cannot be empty',
        'Due date must be in YYYY-MM-DD format',
      ]),
    );
    expect(await sendQuery('task-list', 'status=zzz', 'en')).toEqual([
      'Invalid status',
    ]);
    expect(await sendQuery('task-list', 'status=zzz', 'pt-BR')).toEqual([
      'Status inválido',
    ]);
  });

  it('document request create/list/reject', async () => {
    const bad = {
      title: 'x'.repeat(201),
      description: 'y'.repeat(2001),
      dueDate: 'x',
      targetFolderId: 'a',
      customerServiceFlowStepId: 'b',
      serviceFlowStepDocumentId: 'c',
    };
    expect(await send('request', bad, 'en')).toEqual(
      expect.arrayContaining([
        'Title must be at most 200 characters',
        'Description must be at most 2000 characters',
        'Due date must be in YYYY-MM-DD format',
        'Invalid destination folder',
        'Invalid step',
        'Invalid expected document',
      ]),
    );
    expect(await send('request', bad, 'pt-BR')).toEqual(
      expect.arrayContaining([
        'Título deve ter no máximo 200 caracteres',
        'Pasta de destino inválida',
        'Etapa inválida',
        'Documento esperado inválido',
      ]),
    );
    expect(await sendQuery('request-list', 'status=zzz', 'en')).toEqual([
      'Invalid status',
    ]);
    expect(await send('reject', { reason: '' }, 'en')).toEqual(
      expect.arrayContaining(['Enter the reason']),
    );
    expect(await send('reject', { reason: '' }, 'pt-BR')).toEqual(
      expect.arrayContaining(['Informe o motivo']),
    );
    expect(await send('reject', { reason: 'r'.repeat(501) }, 'en')).toEqual([
      'Reason must be at most 500 characters',
    ]);
  });

  it('portal invite, share and link DTOs', async () => {
    expect(
      await send(
        'invite',
        {
          email: 'nope',
          representativeName: '',
          representativeCpf: 'c'.repeat(21),
        },
        'en',
      ),
    ).toEqual(
      expect.arrayContaining([
        'Email must be a valid email address',
        "Legal representative's name cannot be empty",
        "Legal representative's CPF is invalid",
      ]),
    );
    expect(
      await send('invite', { email: 'nope', representativeName: 5 }, 'pt-BR'),
    ).toEqual(
      expect.arrayContaining([
        'Email deve ser um email válido',
        'Nome do representante deve ser um texto',
      ]),
    );
    expect(await send('share', { notify: 'x' }, 'en')).toEqual([
      'Notify must be true or false',
    ]);
    expect(await send('share', { notify: 'x' }, 'pt-BR')).toEqual([
      'Notify deve ser um booleano',
    ]);
    expect(
      await send('link', { documentId: 'nope', visibleInPortal: 'x' }, 'en'),
    ).toEqual(
      expect.arrayContaining([
        'DocumentId must be a valid UUID',
        'VisibleInPortal must be true or false',
      ]),
    );
  });
});
