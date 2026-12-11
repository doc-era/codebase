import { Body, Controller, INestApplication, Post } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createAppValidationPipe } from '../../../../../../shared/i18n/validation-exception.factory';
import { AllExceptionsFilter } from '../../../../../../shared/filters/all-exceptions.filter';
import { I18nService } from '../../../../../../shared/i18n/i18n.service';
import { RecalculateFolderDepartmentsPublisher } from '../../events/recalculate-folder-departments.publisher';
import { CreateFolderDto } from '../../dto/create-folder.dto';
import { CheckFolderAccessUseCase } from './check-folder-access.useCase';
import { MoveFolderUseCase } from './move-folder.useCase';
import { ListDocumentVersionsUseCase } from '../documents/list-document-versions.useCase';

jest.setTimeout(60_000);

let orgId = '';
let userId = '';

@Controller('test-folders')
class TestFoldersController {
  constructor(
    private readonly moveFolder: MoveFolderUseCase,
    private readonly listVersions: ListDocumentVersionsUseCase,
  ) {}

  @Post('move')
  move() {
    return this.moveFolder.execute({
      folderId: randomUUID(),
      organizationId: orgId,
      userId,
    });
  }

  @Post('versions')
  versions() {
    return this.listVersions.execute({
      documentId: randomUUID(),
      organizationId: orgId,
      userId,
    } as any);
  }

  @Post('create')
  create(@Body() dto: CreateFolderDto) {
    return dto;
  }
}

describe('Folders errors (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      controllers: [TestFoldersController],
      providers: [
        MoveFolderUseCase,
        ListDocumentVersionsUseCase,
        CheckFolderAccessUseCase,
        RecalculateFolderDepartmentsPublisher,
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

  it('answers a missing folder in the request language, 404 and a code', async () => {
    const en = await post('/test-folders/move', {}, 'en');
    expect(en.status).toBe(404);
    expect(en.body.code).toBe('errors.documents.folderNotFound');
    expect(en.body.message).toBe('Folder not found.');

    const pt = await post('/test-folders/move', {});
    expect(pt.status).toBe(404);
    expect(pt.body.message).toBe('Pasta não encontrada');
  });

  it('answers a missing document (versions list) with the same status', async () => {
    const en = await post('/test-folders/versions', {}, 'en');
    expect(en.status).toBe(404);
    expect(en.body.code).toBe('errors.documents.notFound');
  });

  it('translates create-folder DTO errors', async () => {
    const en = await post(
      '/test-folders/create',
      { name: 'x'.repeat(300) },
      'en',
    );
    expect(en.status).toBe(400);
    expect(en.body.message).toBe('Name must be at most 255 characters');

    const uuid = await post(
      '/test-folders/create',
      { name: 'ok', parentFolderId: 'nope' },
      'en',
    );
    expect(uuid.body.message).toBe('Parent folder ID must be a valid UUID');

    const pt = await post('/test-folders/create', {
      name: 'x'.repeat(300),
    });
    expect(pt.body.message).toBe('Nome deve ter no máximo 255 caracteres');
  });
});
