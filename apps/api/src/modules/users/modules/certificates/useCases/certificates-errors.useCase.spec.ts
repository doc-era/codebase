import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { createUser } from '../../../../../../tests/factories/user.factory';
import {
  CertificateType,
  UserCertificate,
} from '../../../../../database/models/user-certificate.model';
import { CertificateValidationService } from '../services/certificate-validation.service';
import { DeleteCertificateUseCase } from './delete-certificate.useCase';
import { GetDecryptedCertificateUseCase } from './get-decrypted-certificate.useCase';
import { UploadCertificateUseCase } from './upload-certificate.useCase';

jest.setTimeout(60_000);

describe('Certificate use cases errors', () => {
  let module: TestingModule;
  let deleteCertificate: DeleteCertificateUseCase;
  let getDecrypted: GetDecryptedCertificateUseCase;
  let upload: UploadCertificateUseCase;
  const validation = { validateCertificate: jest.fn() };

  const createCertificate = async (userId: string, isValid = true) =>
    UserCertificate.create({
      userId,
      certificateData: 'x',
      certificatePassword: 'x',
      certificateName: 'Meu certificado',
      certificateType: CertificateType.A1,
      subjectName: 'CN=Fulano',
      issuerName: 'CN=AC',
      validFrom: new Date('2020-01-01'),
      validUntil: new Date('2030-01-01'),
      isValid,
      serialNumber: randomUUID(),
      metadata: {},
    } as any);

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        DeleteCertificateUseCase,
        GetDecryptedCertificateUseCase,
        UploadCertificateUseCase,
        { provide: CertificateValidationService, useValue: validation },
      ],
    }).compile();
    deleteCertificate = module.get(DeleteCertificateUseCase);
    getDecrypted = module.get(GetDecryptedCertificateUseCase);
    upload = module.get(UploadCertificateUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  it('delete: not found and someone else certificate', async () => {
    const owner = await createUser();
    const other = await createUser();
    const certificate = await createCertificate(owner.id);

    await expect(
      deleteCertificate.execute({
        userId: owner.id,
        certificateId: randomUUID(),
      }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.certificates.notFound',
    });
    await expect(
      deleteCertificate.execute({
        userId: other.id,
        certificateId: certificate.id,
      }),
    ).rejects.toMatchObject({
      status: 403,
      code: 'errors.certificates.deleteDenied',
    });
  });

  it('get decrypted: not found, someone else and expired', async () => {
    const owner = await createUser();
    const other = await createUser();
    const certificate = await createCertificate(owner.id);
    const expired = await createCertificate(owner.id, false);

    await expect(
      getDecrypted.execute({ userId: owner.id, certificateId: randomUUID() }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.certificates.notFound',
    });
    await expect(
      getDecrypted.execute({ userId: other.id, certificateId: certificate.id }),
    ).rejects.toMatchObject({
      status: 403,
      code: 'errors.certificates.accessDenied',
    });
    await expect(
      getDecrypted.execute({ userId: owner.id, certificateId: expired.id }),
    ).rejects.toMatchObject({
      status: 403,
      code: 'errors.certificates.expired',
    });
  });

  it('upload: surfaces the validation code and params', async () => {
    const user = await createUser();
    const dto = { certificateFile: 'x', password: 'y', name: 'n' };

    validation.validateCertificate.mockReturnValueOnce({
      isValid: false,
      errorCode: 'errors.certificates.wrongPassword',
    });
    await expect(
      upload.execute({ userId: user.id, dto }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.certificates.wrongPassword',
    });

    validation.validateCertificate.mockReturnValueOnce({
      isValid: false,
      errorCode: 'errors.certificates.validationFailed',
      errorParams: { detail: 'boom' },
    });
    await expect(
      upload.execute({ userId: user.id, dto }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.certificates.validationFailed',
      params: { detail: 'boom' },
    });

    validation.validateCertificate.mockReturnValueOnce({ isValid: false });
    await expect(
      upload.execute({ userId: user.id, dto }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.certificates.invalid',
    });
  });
});
