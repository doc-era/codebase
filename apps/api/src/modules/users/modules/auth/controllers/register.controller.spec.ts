import { INestApplication } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../../../tests/mocks/email.mockModule';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { createAppValidationPipe } from '../../../../../shared/i18n/validation-exception.factory';
import { AcceptInvitationUseCase } from '../../../../organizations/useCases/accept-invitation.useCase';
import { CreateSubscriptionUseCase } from '../../../../organizations/modules/subscriptions/useCases/create-subscription.useCase';
import { InitializeOrganizationDepartmentsUseCase } from '../../../../organizations/modules/departments/useCases/initialize-organization-departments.useCase';
import { InitializeOrganizationPermissionSetsUseCase } from '../../../../organizations/useCases/initialize-organization-permission-sets.useCase';
import User from '../../../../../database/models/user.model';
import { RegisterUseCase } from '../useCases/register.useCase';
import { RegisterController } from './register.controller';

describe('RegisterController (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
      controllers: [RegisterController],
      providers: [
        AcceptInvitationUseCase,
        CreateSubscriptionUseCase,
        InitializeOrganizationDepartmentsUseCase,
        InitializeOrganizationPermissionSetsUseCase,
        RegisterUseCase,
      ],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(createAppValidationPipe());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    await module.close();
  });

  const register = (acceptLanguage?: string) => {
    const email = generateUniqueEmail('register-lang');
    const req = request(app.getHttpServer()).post('/auth/register');
    if (acceptLanguage) req.set('Accept-Language', acceptLanguage);
    return req
      .send({
        email,
        password: 'Senha@12345',
        firstName: 'Ana',
        lastName: 'Lima',
      })
      .then((res) => ({ res, email }));
  };

  it.each([
    ['en-US,en;q=0.9', 'en'],
    ['pt-BR', 'pt-BR'],
    [undefined, 'pt-BR'],
    ['fr', 'pt-BR'],
  ])(
    'stores the Accept-Language %s as the user language (%s)',
    async (header, expected) => {
      const { res, email } = await register(header);
      expect(res.status).toBe(201);
      const user = await User.findOne({ where: { email } });
      expect(user?.language).toBe(expected);
    },
  );
});
