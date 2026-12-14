import {
  Body,
  Controller,
  Get,
  HttpStatus,
  INestApplication,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { createTestModuleBuilder } from '../../../tests/utils/createTestModule';
import { AllExceptionsFilter } from '../../shared/filters/all-exceptions.filter';
import { AppException } from '../../shared/i18n/app.exception';
import { I18nService } from '../../shared/i18n/i18n.service';
import { createAppValidationPipe } from '../../shared/i18n/validation-exception.factory';
import { CreatePermissionSetDto } from './dto/create-permission-set.dto';
import { ListMembersQueryDto } from './dto/list-members-query.dto';
import { UpdateMemberBiometricVerificationDto } from './dto/update-member-biometric-verification.dto';
import { UpdateMemberPermissionSetsDto } from './dto/update-member-permission-sets.dto';
import { UpdateOrganizationDto } from './dto/update-organization.dto';
import { UpdateOrganizationSlugDto } from './dto/update-organization-slug.dto';
import { UpdatePermissionSetDto } from './dto/update-permission-set.dto';

jest.setTimeout(60_000);

@Controller('organizations-probe')
class OrganizationsProbeController {
  @Post('permission-set')
  create(@Body() dto: CreatePermissionSetDto) {
    return dto;
  }

  @Patch('permission-set')
  update(@Body() dto: UpdatePermissionSetDto) {
    return dto;
  }

  @Get('members')
  members(@Query() dto: ListMembersQueryDto) {
    return dto;
  }

  @Patch('member-biometric')
  biometric(@Body() dto: UpdateMemberBiometricVerificationDto) {
    return dto;
  }

  @Patch('member-permission-sets')
  memberSets(@Body() dto: UpdateMemberPermissionSetsDto) {
    return dto;
  }

  @Patch('organization')
  organization(@Body() dto: UpdateOrganizationDto) {
    return dto;
  }

  @Patch('slug')
  slug(@Body() dto: UpdateOrganizationSlugDto) {
    return dto;
  }

  @Get('default-set')
  defaultSet() {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      'errors.organizations.permissionSets.cannotDeleteDefault',
      { name: 'Proprietário' },
    );
  }

  @Get('slug-taken')
  slugTaken() {
    throw new AppException(
      HttpStatus.CONFLICT,
      'errors.organizations.slugTaken',
    );
  }
}

describe('Organizations errors (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;

  const send = (
    method: 'post' | 'patch' | 'get',
    path: string,
    lang: string,
    body?: object,
  ) => {
    const req = request(app.getHttpServer())
      [method](`/organizations-probe/${path}`)
      .set('Accept-Language', lang);
    return body ? req.send(body) : req;
  };

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      controllers: [OrganizationsProbeController],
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

  it('translates permission set DTO messages', async () => {
    const body = { name: 'a', description: 'b', permissionIds: [] };
    const en = await send('post', 'permission-set', 'en', body);
    expect(en.status).toBe(400);
    expect(en.body.errors).toEqual(
      expect.arrayContaining([
        'Name must be at least 3 characters',
        'Description must be at least 3 characters',
        'There must be at least one permission ID',
      ]),
    );
    const pt = await send('patch', 'permission-set', 'pt-BR', {
      name: 1,
      permissionIds: 'x',
    });
    expect(pt.body.errors).toEqual(
      expect.arrayContaining([
        'Nome deve ser uma string',
        'IDs de permissões deve ser um array',
      ]),
    );
  });

  it('translates the members query DTO', async () => {
    const res = await request(app.getHttpServer())
      .get(
        '/organizations-probe/members?page=0&limit=500&sortBy=x&sortOrder=up',
      )
      .set('Accept-Language', 'en');
    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual(
      expect.arrayContaining([
        'Page must be at least 1',
        'Limit must be at most 100',
        'Invalid sort field',
        'Invalid sort direction',
      ]),
    );
    const pt = await request(app.getHttpServer())
      .get('/organizations-probe/members?page=0')
      .set('Accept-Language', 'pt-BR');
    expect(pt.body.errors).toEqual(
      expect.arrayContaining(['Página deve ser no mínimo 1']),
    );
  });

  it('translates member, biometric, slug and organization DTOs', async () => {
    const sets = await send('patch', 'member-permission-sets', 'en', {
      permissionSetIds: [],
    });
    expect(sets.body.errors).toEqual(
      expect.arrayContaining(['At least one permission set is required']),
    );
    const bio = await send('patch', 'member-biometric', 'pt-BR', {});
    expect(bio.body.errors).toEqual(
      expect.arrayContaining(['ID de verificação biométrica é obrigatório']),
    );
    const slug = await send('patch', 'slug', 'en', { slug: 'A' });
    expect(slug.body.errors).toEqual(
      expect.arrayContaining(['Invalid address']),
    );
    const org = await send('patch', 'organization', 'en', {
      name: 'ab',
      document: '123',
    });
    expect(org.body.errors).toEqual(
      expect.arrayContaining(['Invalid CPF or CNPJ']),
    );
    const orgPt = await send('patch', 'organization', 'pt-BR', {
      name: 'ab',
      document: '123',
    });
    expect(orgPt.body.errors).toEqual(
      expect.arrayContaining(['CPF ou CNPJ inválido']),
    );
  });

  it('keeps the status, adds the code and interpolates the name', async () => {
    const en = await send('get', 'default-set', 'en');
    expect(en.status).toBe(400);
    expect(en.body.code).toBe(
      'errors.organizations.permissionSets.cannotDeleteDefault',
    );
    expect(en.body.message).toBe(
      'Cannot delete the default permission set: Proprietário',
    );
    const pt = await send('get', 'slug-taken', 'pt-BR');
    expect(pt.status).toBe(409);
    expect(pt.body.message).toBe('Este endereço já está em uso');
  });
});
