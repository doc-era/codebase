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
import { CreateCommentDto } from '../../dto/comments/create-comment.dto';
import { UpdateCommentDto } from '../../dto/comments/update-comment.dto';
import { ListCommentsQueryDto } from '../../dto/comments/list-comments-query.dto';
import { AssignDocumentTypesDto } from '../../dto/document-types/assign-document-types.dto';
import { CreateDocumentTypeDto } from '../../dto/document-types/create-document-type.dto';
import { ListDocumentTypesQueryDto } from '../../dto/document-types/list-document-types-query.dto';
import { UpdateDocumentTypeDto } from '../../dto/document-types/update-document-type.dto';
import { GetDocumentTypeUseCase } from '../document-types/get-document-type.useCase';

jest.setTimeout(60_000);

let orgId = '';

@Controller('test-comments')
class TestCommentsController {
  constructor(private readonly getType: GetDocumentTypeUseCase) {}

  @Post('type')
  type() {
    return this.getType.execute({ id: randomUUID(), organizationId: orgId });
  }
  @Post('create')
  create(@Body() dto: CreateCommentDto) {
    return dto;
  }
  @Post('update')
  update(@Body() dto: UpdateCommentDto) {
    return dto;
  }
  @Post('list')
  list(@Query() dto: ListCommentsQueryDto) {
    return dto;
  }
  @Post('assign')
  assign(@Body() dto: AssignDocumentTypesDto) {
    return dto;
  }
  @Post('create-type')
  createType(@Body() dto: CreateDocumentTypeDto) {
    return dto;
  }
  @Post('update-type')
  updateType(@Body() dto: UpdateDocumentTypeDto) {
    return dto;
  }
  @Post('list-types')
  listTypes(@Query() dto: ListDocumentTypesQueryDto) {
    return dto;
  }
}

describe('Comments and document types errors (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      controllers: [TestCommentsController],
      providers: [GetDocumentTypeUseCase],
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
    (await send('/test-comments/list', {}, language, query)).body.message;

  it('answers a missing document type with status, code and language', async () => {
    const en = await send('/test-comments/type', {}, 'en');
    expect(en.status).toBe(404);
    expect(en.body.code).toBe('errors.documentTypes.notFound');
    expect(en.body.message).toBe('Document type not found.');
    const pt = await send('/test-comments/type', {});
    expect(pt.body.message).toBe('Tipo de documento não encontrado');
  });

  it('translates the comment DTO errors', async () => {
    expect(await message('/test-comments/create', { content: '' })).toBe(
      'Comment content is required',
    );
    expect(
      await message('/test-comments/create', {
        content: 'x',
        documentVersionId: 'nope',
      }),
    ).toBe('Version ID must be a valid UUID');
    expect(
      await message('/test-comments/create', {
        content: 'x',
        parentCommentId: 'nope',
      }),
    ).toBe('Parent comment ID must be a valid UUID');
    expect(await message('/test-comments/update', { content: '' })).toBe(
      'Comment content is required',
    );
    expect(
      await message('/test-comments/update', { content: '' }, 'pt-BR'),
    ).toBe('O conteúdo do comentário é obrigatório');
  });

  it('translates the list comments query errors', async () => {
    expect(await queryMessage('?isResolved=maybe')).toBe(
      'isResolved must be a boolean value',
    );
    expect(await queryMessage('?page=0')).toBe('Page must be at least 1');
    expect(await queryMessage('?limit=101')).toBe('Limit must be at most 100');
    expect(await queryMessage('?sortBy=name')).toBe(
      'sortBy must be "createdAt"',
    );
    expect(await queryMessage('?sortOrder=up')).toBe(
      'sortOrder must be "ASC" or "DESC"',
    );
    expect(await queryMessage('?limit=101', 'pt-BR')).toBe(
      'Limite deve ser no máximo 100',
    );
  });

  it('translates the document type DTO errors', async () => {
    expect(
      await message('/test-comments/assign', { documentTypeIds: ['x'] }),
    ).toBe('Each document type ID must be a valid UUID');
    expect(await message('/test-comments/create-type', { name: '' })).toBe(
      'Name is required',
    );
    expect(
      await message('/test-comments/create-type', { name: 'y'.repeat(256) }),
    ).toBe('Name must be at most 255 characters');
    expect(
      await message('/test-comments/update-type', { name: 'y'.repeat(256) }),
    ).toBe('Name must be at most 255 characters');
    expect(
      (await send('/test-comments/list-types', {}, 'en', '?page=1.5')).body
        .message,
    ).toBe('Page must be an integer');
    expect(
      (await send('/test-comments/list-types', {}, 'en', '?limit=0')).body
        .message,
    ).toBe('Limit must be at least 1');
  });
});
