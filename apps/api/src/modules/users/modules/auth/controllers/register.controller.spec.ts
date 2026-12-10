import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { createAppValidationPipe } from '../../../../../shared/i18n/validation-exception.factory';
import { RegisterUseCase } from '../useCases/register.useCase';
import { RegisterController } from './register.controller';

/**
 * The controller passes the negotiated Accept-Language to the use case
 * (register.useCase.spec covers storing it). The use case is mocked: real
 * registrations here would race register.useCase.spec on the "workspace" slug.
 */
describe('RegisterController (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;
  const execute = jest.fn().mockResolvedValue({ id: 'user-1' });

  beforeAll(async () => {
    module = await Test.createTestingModule({
      controllers: [RegisterController],
      providers: [{ provide: RegisterUseCase, useValue: { execute } }],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(createAppValidationPipe());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    await module.close();
  });

  it.each([
    ['en-US,en;q=0.9', 'en'],
    ['pt-BR', 'pt-BR'],
    [undefined, 'pt-BR'],
    ['fr', 'pt-BR'],
  ])(
    'passes the Accept-Language %s to the use case as language %s',
    async (header, expected) => {
      execute.mockClear();
      const req = request(app.getHttpServer()).post('/auth/register');
      if (header) req.set('Accept-Language', header);
      const body = {
        email: 'ana@example.com',
        password: 'Senha@12345',
        firstName: 'Ana',
        lastName: 'Lima',
      };
      const res = await req.send(body);
      expect(res.status).toBe(201);
      expect(execute).toHaveBeenCalledWith({ ...body, language: expected });
    },
  );
});
