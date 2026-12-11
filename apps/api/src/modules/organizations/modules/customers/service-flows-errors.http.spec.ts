import {
  Body,
  Controller,
  Get,
  HttpStatus,
  INestApplication,
  Post,
} from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { createTestModuleBuilder } from '../../../../../tests/utils/createTestModule';
import { AllExceptionsFilter } from '../../../../shared/filters/all-exceptions.filter';
import { AppException } from '../../../../shared/i18n/app.exception';
import { I18nService } from '../../../../shared/i18n/i18n.service';
import { createAppValidationPipe } from '../../../../shared/i18n/validation-exception.factory';
import { CreateServiceFlowDto } from './dto/service-flows/create-service-flow.dto';
import { UpdateServiceFlowDto } from './dto/service-flows/update-service-flow.dto';

jest.setTimeout(60_000);

@Controller('service-flows-probe')
class ServiceFlowsProbeController {
  @Post('create')
  create(@Body() dto: CreateServiceFlowDto) {
    return dto;
  }

  @Post('update')
  update(@Body() dto: UpdateServiceFlowDto) {
    return dto;
  }

  @Get('not-found')
  notFound() {
    throw new AppException(
      HttpStatus.NOT_FOUND,
      'errors.customers.serviceFlows.notFound',
    );
  }

  @Get('bad-type')
  badType() {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      'errors.customers.serviceFlows.entryTypeInvalid',
      { types: 'revenue, cost' },
    );
  }

  @Get('missing-docs')
  missingDocs() {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      'errors.customers.serviceFlows.missingRequiredDocuments',
      { names: 'RG, CPF' },
    );
  }
}

describe('Service flow errors (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      controllers: [ServiceFlowsProbeController],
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

  it('translates DTO messages by request language', async () => {
    const bad = { name: 'Flow', folderTemplate: 'x' };
    const en = await request(app.getHttpServer())
      .post('/service-flows-probe/create')
      .set('Accept-Language', 'en')
      .send(bad);
    expect(en.status).toBe(400);
    expect(en.body.errors).toEqual(
      expect.arrayContaining(['folderTemplate must be a list']),
    );
    const pt = await request(app.getHttpServer())
      .post('/service-flows-probe/update')
      .set('Accept-Language', 'pt-BR')
      .send({ folderTemplate: [1] });
    expect(pt.status).toBe(400);
    expect(pt.body.errors).toEqual(
      expect.arrayContaining(['Cada pasta deve ser um texto']),
    );
    const enEach = await request(app.getHttpServer())
      .post('/service-flows-probe/update')
      .set('Accept-Language', 'en')
      .send({ folderTemplate: [1] });
    expect(enEach.body.errors).toEqual(
      expect.arrayContaining(['Each folder must be a text']),
    );
  });

  it('keeps the status, adds the code and translates the message', async () => {
    const en = await request(app.getHttpServer())
      .get('/service-flows-probe/not-found')
      .set('Accept-Language', 'en');
    expect(en.status).toBe(404);
    expect(en.body.code).toBe('errors.customers.serviceFlows.notFound');
    expect(en.body.message).toBe('Service flow not found');
    const pt = await request(app.getHttpServer())
      .get('/service-flows-probe/not-found')
      .set('Accept-Language', 'pt-BR');
    expect(pt.status).toBe(404);
    expect(pt.body.message).toBe('Fluxo de serviço não encontrado');
  });

  it('interpolates params in both languages', async () => {
    const types = await request(app.getHttpServer())
      .get('/service-flows-probe/bad-type')
      .set('Accept-Language', 'en');
    expect(types.status).toBe(400);
    expect(types.body.message).toBe('Invalid type. Use: revenue, cost');
    const docs = await request(app.getHttpServer())
      .get('/service-flows-probe/missing-docs')
      .set('Accept-Language', 'pt-BR');
    expect(docs.body.message).toBe(
      'Não é possível avançar. Faltam documentos obrigatórios: RG, CPF',
    );
    const docsEn = await request(app.getHttpServer())
      .get('/service-flows-probe/missing-docs')
      .set('Accept-Language', 'en');
    expect(docsEn.body.message).toBe(
      'Cannot advance. Required documents are missing: RG, CPF',
    );
  });
});
