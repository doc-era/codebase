import { INestApplication } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { createTestModuleBuilder } from '../../../tests/utils/createTestModule';
import { AllExceptionsFilter } from '../../shared/filters/all-exceptions.filter';
import { I18nService } from '../../shared/i18n/i18n.service';
import { UploadFileUseCase } from '../storage/useCases/uploadFile.useCase';
import { RekognitionService } from './services/rekognition.service';
import { GetVerificationStatusController } from './controllers/get-verification-status.controller';
import { SubmitBiometricVerificationController } from './controllers/submit-biometric-verification.controller';
import { CheckVerificationStatusUseCase } from './useCases/check-verification-status.useCase';
import { SubmitBiometricVerificationUseCase } from './useCases/submit-biometric-verification.useCase';

jest.setTimeout(60_000);

describe('Biometric verification errors (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      controllers: [
        GetVerificationStatusController,
        SubmitBiometricVerificationController,
      ],
      providers: [
        CheckVerificationStatusUseCase,
        SubmitBiometricVerificationUseCase,
        { provide: UploadFileUseCase, useValue: { execute: jest.fn() } },
        { provide: RekognitionService, useValue: {} },
      ],
    }).compile();
    app = module.createNestApplication();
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

  it('answers an unknown verification token in English with the code', async () => {
    const res = await request(app.getHttpServer())
      .get('/biometric-verification/status/nope')
      .set('Accept-Language', 'en');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('errors.biometric.verificationTokenNotFound');
    expect(res.body.message).toBe(
      'This verification link is invalid or could not be found.',
    );
  });

  it('keeps the Portuguese text without a header', async () => {
    const res = await request(app.getHttpServer()).get(
      '/biometric-verification/status/nope',
    );
    expect(res.status).toBe(404);
    expect(res.body.message).toBe(
      'Token de verificação não encontrado ou inválido',
    );
  });

  it('asks for the document photo when the upload is missing', async () => {
    const res = await request(app.getHttpServer())
      .post('/biometric-verification/submit')
      .set('Accept-Language', 'en')
      .field('token', 'abc');
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('errors.biometric.documentPhotoRequired');
    expect(res.body.message).toBe('The document photo is required.');
  });
});
