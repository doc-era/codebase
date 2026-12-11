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
import { createTestModuleBuilder } from '../../../../../tests/utils/createTestModule';
import { AllExceptionsFilter } from '../../../../shared/filters/all-exceptions.filter';
import { AppException } from '../../../../shared/i18n/app.exception';
import { I18nService } from '../../../../shared/i18n/i18n.service';
import { createAppValidationPipe } from '../../../../shared/i18n/validation-exception.factory';
import { UploadCertificateDto } from '../../../users/modules/certificates/dto/upload-certificate.dto';
import { AssignMemberDepartmentsDto } from './dto/assign-member-departments.dto';
import { CreateDepartmentDto } from './dto/create-department.dto';
import { ListDepartmentsQueryDto } from './dto/list-departments-query.dto';
import { UpdateDepartmentDto } from './dto/update-department.dto';

jest.setTimeout(60_000);

@Controller('departments-probe')
class DepartmentsProbeController {
  @Post('department')
  create(@Body() dto: CreateDepartmentDto) {
    return dto;
  }

  @Patch('department')
  update(@Body() dto: UpdateDepartmentDto) {
    return dto;
  }

  @Get('list')
  list(@Query() dto: ListDepartmentsQueryDto) {
    return dto;
  }

  @Patch('assign')
  assign(@Body() dto: AssignMemberDepartmentsDto) {
    return dto;
  }

  @Post('certificate')
  certificate(@Body() dto: UploadCertificateDto) {
    return dto;
  }

  @Get('exclusive')
  exclusive() {
    throw new AppException(
      HttpStatus.CONFLICT,
      'errors.organizations.departments.hasExclusiveItems',
    );
  }

  @Get('cert-failed')
  certFailed() {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      'errors.certificates.validationFailed',
      { detail: 'boom' },
    );
  }
}

describe('Departments and certificates errors (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;

  const call = (
    method: 'post' | 'patch' | 'get',
    path: string,
    lang: string,
    body?: object,
  ) => {
    const req = request(app.getHttpServer())
      [method](`/departments-probe/${path}`)
      .set('Accept-Language', lang);
    return body ? req.send(body) : req;
  };

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      controllers: [DepartmentsProbeController],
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

  it('translates the department DTOs', async () => {
    const en = await call('post', 'department', 'en', {
      name: 'a',
      description: 'x'.repeat(501),
    });
    expect(en.status).toBe(400);
    expect(en.body.errors).toEqual(
      expect.arrayContaining([
        'Name must be at least 2 characters',
        "Description can't exceed 500 characters",
      ]),
    );
    const pt = await call('patch', 'department', 'pt-BR', {
      name: 1,
      description: 2,
    });
    expect(pt.body.errors).toEqual(
      expect.arrayContaining([
        'Nome deve ser uma string',
        'Descrição deve ser uma string',
      ]),
    );
  });

  it('translates the list query and the assignment DTO', async () => {
    const list = await request(app.getHttpServer())
      .get('/departments-probe/list?page=0&limit=500')
      .set('Accept-Language', 'en');
    expect(list.body.errors).toEqual(
      expect.arrayContaining([
        'Page must be at least 1',
        'Limit must be at most 100',
      ]),
    );
    const assign = await call('patch', 'assign', 'pt-BR', {
      departmentIds: ['x'],
    });
    expect(assign.body.errors).toEqual(
      expect.arrayContaining([
        'Cada ID de departamento deve ser um UUID válido',
      ]),
    );
    const assignEn = await call('patch', 'assign', 'en', {
      departmentIds: 'x',
    });
    expect(assignEn.body.errors).toEqual(
      expect.arrayContaining(['Department IDs must be a list']),
    );
  });

  it('translates the certificate upload DTO', async () => {
    const en = await call('post', 'certificate', 'en', {});
    expect(en.body.errors).toEqual(
      expect.arrayContaining([
        'Certificate file is required',
        'Password is required',
        'Name is required',
      ]),
    );
    const pt = await call('post', 'certificate', 'pt-BR', {});
    expect(pt.body.errors).toEqual(
      expect.arrayContaining(['Arquivo do certificado é obrigatório']),
    );
  });

  it('keeps the status and adds the code', async () => {
    const pt = await call('get', 'exclusive', 'pt-BR');
    expect(pt.status).toBe(409);
    expect(pt.body.code).toBe(
      'errors.organizations.departments.hasExclusiveItems',
    );
    expect(pt.body.message).toBe(
      'Este departamento ainda restringe documentos ou pastas. Mude a restrição deles antes de excluí-lo.',
    );
    const en = await call('get', 'cert-failed', 'en');
    expect(en.status).toBe(400);
    expect(en.body.message).toBe('Error validating certificate: boom');
  });
});
