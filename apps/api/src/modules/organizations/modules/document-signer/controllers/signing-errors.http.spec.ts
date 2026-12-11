import { INestApplication } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../../../tests/mocks/email.mockModule';
import { createAppValidationPipe } from '../../../../../shared/i18n/validation-exception.factory';
import { AllExceptionsFilter } from '../../../../../shared/filters/all-exceptions.filter';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import { GetSignatureInfoController } from './get-signature-info.controller';
import { UpdateSignerLanguageController } from './update-signer-language.controller';
import { RequestSigningCodeController } from './request-signing-code.controller';
import { GetSignatureInfoByTokenUseCase } from '../useCases/get-signature-info-by-token.useCase';
import { UpdateSignerLanguageByTokenUseCase } from '../useCases/update-signer-language-by-token.useCase';
import { RequestSigningCodeUseCase } from '../useCases/request-signing-code.useCase';

jest.setTimeout(60_000);

describe('External signer errors (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
      controllers: [
        GetSignatureInfoController,
        UpdateSignerLanguageController,
        RequestSigningCodeController,
      ],
      providers: [
        GetSignatureInfoByTokenUseCase,
        UpdateSignerLanguageByTokenUseCase,
        RequestSigningCodeUseCase,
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

  it('answers an unknown token in English with the code', async () => {
    const res = await request(app.getHttpServer())
      .get('/public/sign/nope/info')
      .set('Accept-Language', 'en');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('errors.signing.signerLinkInvalidOrNotFound');
    expect(res.body.message).toBe(
      'This signing link is invalid or could not be found. Please check the link in your email.',
    );
  });

  it('keeps the Portuguese text without a header', async () => {
    const res = await request(app.getHttpServer()).get(
      '/public/sign/nope/info',
    );
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('errors.signing.signerLinkInvalidOrNotFound');
    expect(res.body.message).toBe(
      'Token de assinatura inválido ou não encontrado',
    );
  });

  it('answers the language route like the info route', async () => {
    const res = await request(app.getHttpServer())
      .patch('/public/sign/nope/language')
      .set('Accept-Language', 'en')
      .send({ language: 'en' });
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('errors.signing.signerLinkInvalidOrNotFound');
  });

  it('translates DTO validation messages', async () => {
    const res = await request(app.getHttpServer())
      .post('/public/sign/nope/request-code')
      .set('Accept-Language', 'en')
      .send({ email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Enter a valid email address');
    const pt = await request(app.getHttpServer())
      .post('/public/sign/nope/request-code')
      .send({ email: 'not-an-email' });
    expect(pt.body.message).toBe('E-mail deve ser um endereço válido');
  });
});
