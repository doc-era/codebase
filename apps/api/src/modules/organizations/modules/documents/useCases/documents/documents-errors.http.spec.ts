import { Body, Controller, Post } from '@nestjs/common';
import { INestApplication } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createAppValidationPipe } from '../../../../../../shared/i18n/validation-exception.factory';
import { AllExceptionsFilter } from '../../../../../../shared/filters/all-exceptions.filter';
import { I18nService } from '../../../../../../shared/i18n/i18n.service';
import { CheckProductActiveUseCase } from '../../../products/useCases/check-product-active.useCase';
import { DocumentVersionCreatedPublisher } from '../../events/documentVersionCreated.publisher';
import { CreateDocumentDto } from '../../dto/create-document.dto';
import { UploadVersionUseCase } from './upload-version.useCase';

jest.setTimeout(60_000);

let orgId = '';
let userId = '';

@Controller('test-documents')
class TestDocumentsController {
  constructor(private readonly uploadVersion: UploadVersionUseCase) {}

  @Post('versions')
  upload() {
    return this.uploadVersion.execute({
      documentId: randomUUID(),
      organizationId: orgId,
      storageFileId: randomUUID(),
      uploadedByUserId: userId,
    });
  }

  @Post('create')
  create(@Body() dto: CreateDocumentDto) {
    return dto;
  }
}

describe('Documents errors (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      controllers: [TestDocumentsController],
      providers: [
        UploadVersionUseCase,
        CheckProductActiveUseCase,
        DocumentVersionCreatedPublisher,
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
    userId = (await createUser({})).id;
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

  it('answers a missing document in the request language, 404 and a code', async () => {
    const en = await post('/test-documents/versions', {}, 'en');
    expect(en.status).toBe(404);
    expect(en.body.code).toBe('errors.documents.notFound');
    expect(en.body.message).toBe('Document not found.');

    const pt = await post('/test-documents/versions', {});
    expect(pt.status).toBe(404);
    expect(pt.body.code).toBe('errors.documents.notFound');
    expect(pt.body.message).toBe('Documento não encontrado');
  });

  it('translates create-document DTO errors', async () => {
    const en = await post(
      '/test-documents/create',
      { name: 'x'.repeat(300) },
      'en',
    );
    expect(en.status).toBe(400);
    expect(en.body.message).toBe('Name must be at most 255 characters');

    const pt = await post('/test-documents/create', { name: 'x'.repeat(300) });
    expect(pt.body.message).toBe('Nome deve ter no máximo 255 caracteres');
  });
});
