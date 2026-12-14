import {
  Body,
  CanActivate,
  Controller,
  Get,
  INestApplication,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createTestModuleBuilder } from '../../../../../tests/utils/createTestModule';
import { createOrganization } from '../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../tests/factories/organizationMember.factory';
import { createCustomerField } from '../../../../../tests/factories/customerField.factory';
import { CustomerFieldType } from '../../../../database/models/customer-field.model';
import { AllExceptionsFilter } from '../../../../shared/filters/all-exceptions.filter';
import { I18nService } from '../../../../shared/i18n/i18n.service';
import { createAppValidationPipe } from '../../../../shared/i18n/validation-exception.factory';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { CreateCustomerFieldDto } from './dto/create-customer-field.dto';
import { ListCustomersQueryDto } from './dto/list-customers-query.dto';
import { CustomerProductGuard } from './guards/customer-product.guard';
import { CustomerFieldValidationService } from './services/customer-field-validation.service';
import { CheckCustomerProductActiveUseCase } from './useCases/check-customer-product-active.useCase';
import { GetCurrentMemberUseCase } from './useCases/get-current-member.useCase';

jest.setTimeout(60_000);

@Controller('organizations/:orgId/customers-probe')
class CustomersProbeController {
  constructor(
    private readonly fieldValidation: CustomerFieldValidationService,
    private readonly currentMember: GetCurrentMemberUseCase,
  ) {}

  @Post('metadata')
  async metadata(
    @Param('orgId') orgId: string,
    @Body() body: Record<string, unknown>,
  ) {
    await this.fieldValidation.validateMetadata(orgId, body);
    return { ok: true };
  }

  @Get('member/:userId')
  member(@Param('orgId') orgId: string, @Param('userId') userId: string) {
    return this.currentMember.execute({ userId, organizationId: orgId });
  }

  @Post('customer')
  customer(@Body() dto: CreateCustomerDto) {
    return dto;
  }

  @Post('field')
  field(@Body() dto: CreateCustomerFieldDto) {
    return dto;
  }

  @Get('list')
  list(@Query() dto: ListCustomersQueryDto) {
    return dto;
  }
}

const passAuth: CanActivate = { canActivate: () => true };

@Controller('organizations/:orgId/customers-product-probe')
@UseGuards(passAuth, CustomerProductGuard)
class ProductProbeController {
  @Get()
  get() {
    return { ok: true };
  }
}

@Controller('customers-product-probe-no-org')
@UseGuards(CustomerProductGuard)
class NoOrgProductProbeController {
  @Get()
  get() {
    return { ok: true };
  }
}

describe('Customers errors (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;
  const productActive = { execute: jest.fn() };

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      controllers: [
        CustomersProbeController,
        ProductProbeController,
        NoOrgProductProbeController,
      ],
      providers: [
        CustomerFieldValidationService,
        GetCurrentMemberUseCase,
        CustomerProductGuard,
        { provide: CheckCustomerProductActiveUseCase, useValue: productActive },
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
  });

  afterAll(async () => {
    await app.close();
    await module.close();
  });

  const post = (path: string, body: object, language?: string) => {
    const req = request(app.getHttpServer()).post(path).send(body);
    if (language) req.set('Accept-Language', language);
    return req;
  };

  it('required custom field: English sentence, the field name stays verbatim', async () => {
    const org = await createOrganization({});
    const user = await createUser();
    const member = await createOrganizationMember({
      data: { organizationId: org.id, userId: user.id, isActive: true },
    });
    const name = 'Nome da "mãe" & {x}';
    await createCustomerField({
      data: {
        organizationId: org.id,
        createdByMemberId: member.id,
        name,
        key: 'mother',
        isRequired: true,
      },
    });
    const path = `/organizations/${org.id}/customers-probe/metadata`;

    const en = await post(path, {}, 'en');
    expect(en.status).toBe(400);
    expect(en.body.code).toBe('errors.customers.fieldValue.required');
    expect(en.body.message).toBe(`Field "${name}" is required`);

    const pt = await post(path, {});
    expect(pt.status).toBe(400);
    expect(pt.body.message).toBe(`Campo "${name}" é obrigatório`);
  });

  it('field value rules interpolate the user field name and rule values', async () => {
    const org = await createOrganization({});
    const user = await createUser();
    const member = await createOrganizationMember({
      data: { organizationId: org.id, userId: user.id, isActive: true },
    });
    await createCustomerField({
      data: {
        organizationId: org.id,
        createdByMemberId: member.id,
        name: 'Porte',
        key: 'size',
        type: CustomerFieldType.SELECT,
        options: ['P', 'M'],
      },
    });
    const path = `/organizations/${org.id}/customers-probe/metadata`;
    const en = await post(path, { size: 'G' }, 'en');
    expect(en.status).toBe(400);
    expect(en.body.message).toBe(
      'Field "Porte" must be one of the options: P, M',
    );
    const pt = await post(path, { size: 'G' }, 'pt-BR');
    expect(pt.body.message).toBe('Campo "Porte" deve ser uma das opções: P, M');
  });

  it('404 when the member is not active in the organization', async () => {
    const org = await createOrganization({});
    const res = await request(app.getHttpServer())
      .get(`/organizations/${org.id}/customers-probe/member/${randomUUID()}`)
      .set('Accept-Language', 'en');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('errors.notifications.memberNotFound');
    expect(res.body.message).toBe(
      'Member not found or inactive in the organization.',
    );
  });

  it('403 when the customer product is not active', async () => {
    productActive.execute.mockResolvedValue(false);
    const path = `/organizations/${randomUUID()}/customers-product-probe`;
    const en = await request(app.getHttpServer())
      .get(path)
      .set('Accept-Language', 'en');
    expect(en.status).toBe(403);
    expect(en.body.code).toBe('errors.customers.productInactive');
    expect(en.body.message).toContain('Customer Management');
    const pt = await request(app.getHttpServer()).get(path);
    expect(pt.body.message).toBe(
      'O produto Gestão de Clientes não está ativo para esta organização. Entre em contato com o suporte para habilitar este recurso.',
    );
    productActive.execute.mockResolvedValue(true);
    expect((await request(app.getHttpServer()).get(path)).status).toBe(200);
  });

  it('403 when the route has no organization id', async () => {
    const res = await request(app.getHttpServer())
      .get('/customers-product-probe-no-org')
      .set('Accept-Language', 'en');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('errors.organizations.orgIdMissing');
  });

  it('translates the customer, field and list DTO messages', async () => {
    const base = `/organizations/${randomUUID()}/customers-probe`;
    const customer = await post(
      `${base}/customer`,
      { name: 'x', email: 'nope' },
      'en',
    );
    expect(customer.status).toBe(400);
    expect(customer.body.errors).toEqual(
      expect.arrayContaining([
        'Name must be at least 2 characters',
        'Email must be a valid email address',
      ]),
    );
    const ptCustomer = await post(
      `${base}/customer`,
      { name: 'x', email: 'nope' },
      'pt-BR',
    );
    expect(ptCustomer.body.errors).toEqual(
      expect.arrayContaining([
        'Nome deve ter pelo menos 2 caracteres',
        'Email deve ser um email válido',
      ]),
    );

    const field = await post(
      `${base}/field`,
      { name: 'Ok', key: 'Bad Key', type: 'nope' },
      'en',
    );
    expect(field.body.errors).toEqual(
      expect.arrayContaining([
        'Key must start with a lowercase letter and contain only lowercase letters, numbers and underscores',
        'Invalid type',
      ]),
    );

    const list = await request(app.getHttpServer())
      .get(`${base}/list?page=0&sortBy=zzz`)
      .set('Accept-Language', 'en');
    expect(list.body.errors).toEqual(
      expect.arrayContaining([
        'Page must be at least 1',
        'SortBy must be name, createdAt or updatedAt',
      ]),
    );
  });
});
