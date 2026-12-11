import { PutObjectCommand } from '@aws-sdk/client-s3';
import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { createStorageFile } from '../../../../tests/factories/storageFile.factory';
import { createSubscription } from '../../../../tests/factories/subscription.factory';
import { createOrgWithUser } from '../../../../tests/helpers/documents';
import StorageFile from '../../../database/models/storage-file.model';
import { SaveFileRecordUseCase } from './saveFileRecord.useCase';
import { UploadFileUseCase } from './uploadFile.useCase';
import { StorageQuotaService } from '../services/storage-quota.service';

const MAX_INT = 2_147_483_647; // storage_files.size is an INTEGER
const LIMIT = 40 * 1024 * 1024 * 1024; // trial storage limit (40 GiB)

describe('UploadFileUseCase', () => {
  let module: TestingModule;
  let useCase: UploadFileUseCase;
  const s3 = { send: jest.fn() };

  const puts = () =>
    s3.send.mock.calls
      .map(([command]) => command)
      .filter((c) => c instanceof PutObjectCommand) as PutObjectCommand[];

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        UploadFileUseCase,
        SaveFileRecordUseCase,
        StorageQuotaService,
      ],
    })
      .overrideProvider('S3_CLIENT')
      .useValue(s3)
      .compile();
    useCase = module.get(UploadFileUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  beforeEach(() => {
    s3.send.mockReset();
    s3.send.mockResolvedValue({});
  });

  const file = (
    originalname: string,
    size = 12,
    mimetype = 'application/pdf',
  ): Express.Multer.File =>
    ({
      originalname,
      mimetype,
      size,
      buffer: Buffer.alloc(Math.min(size, 16)),
    }) as Express.Multer.File;

  it('rejects a request without a file and sends nothing to S3', async () => {
    await expect(
      useCase.execute({ file: undefined as any, folder: 'documents' }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.storage.noFile',
    });
    expect(s3.send).not.toHaveBeenCalled();
  });

  it('puts the object under folder/user/<uuid>.<ext> and records the original name', async () => {
    const { organization, user } = await createOrgWithUser();

    const result = await useCase.execute({
      file: file('Contrato Social.pdf', 2048),
      folder: 'documents',
      userId: user.id,
      organizationId: organization.id,
    });

    expect(result.key).toMatch(
      new RegExp(`^documents/${user.id}/[0-9a-f-]{36}\\.pdf$`),
    );
    const [put] = puts();
    expect(put.input).toMatchObject({
      Bucket: process.env.AWS_S3_BUCKET_NAME,
      Key: result.key,
      ContentType: 'application/pdf',
      ContentLength: 2048,
    });
    const record = await StorageFile.findByPk(result.id);
    expect(record).toMatchObject({
      key: result.key,
      originalFilename: 'Contrato Social.pdf',
      mimeType: 'application/pdf',
      size: 2048,
      organizationId: organization.id,
      uploadedBy: user.id,
    });
  });

  it('without a user the key is folder/<uuid>.<ext>', async () => {
    const result = await useCase.execute({
      file: file('foto.PNG', 10, 'image/png'),
      folder: 'signature-images',
    });
    expect(result.key).toMatch(/^signature-images\/[0-9a-f-]{36}\.PNG$/);
  });

  it('the same file name uploaded twice never shares a key', async () => {
    const { organization, user } = await createOrgWithUser();
    const params = {
      folder: 'documents',
      userId: user.id,
      organizationId: organization.id,
    };
    const a = await useCase.execute({ ...params, file: file('a.pdf') });
    const b = await useCase.execute({ ...params, file: file('a.pdf') });
    expect(a.key).not.toBe(b.key);
  });

  it.each([
    ['path traversal', '../../other-org/secret.pdf/../../x'],
    ['separators in the extension', 'report.pdf/../../../admin'],
    ['backslashes', 'a.pdf\\..\\..\\b'],
    ['no extension', 'README'],
    ['trailing dots', 'a.pdf..'],
    ['quotes and spaces in the extension', 'a.pdf" onload="x'],
  ])(
    'a hostile file name (%s) cannot steer the S3 key; the name is kept only as metadata',
    async (_, name) => {
      const { organization, user } = await createOrgWithUser();

      const result = await useCase.execute({
        file: file(name),
        folder: 'documents',
        userId: user.id,
        organizationId: organization.id,
      });

      expect(result.key).toMatch(
        new RegExp(`^documents/${user.id}/[0-9a-f-]{36}(\\.[A-Za-z0-9]+)?$`),
      );
      expect(result.key).not.toContain('..');
      expect((await StorageFile.findByPk(result.id))!.originalFilename).toBe(
        name,
      );
    },
  );

  it('does not record the file when the S3 upload fails', async () => {
    const { organization, user } = await createOrgWithUser();
    s3.send.mockRejectedValue(new Error('S3 unavailable'));

    await expect(
      useCase.execute({
        file: file('a.pdf'),
        folder: 'documents',
        userId: user.id,
        organizationId: organization.id,
      }),
    ).rejects.toThrow('S3 unavailable');

    expect(
      await StorageFile.count({ where: { organizationId: organization.id } }),
    ).toBe(0);
  });

  describe('trial storage limit (40 GiB without a Stripe subscription)', () => {
    /** Fill an organization to exactly 20 bytes under the limit. */
    const fillNearLimit = async (organizationId: string) => {
      for (let i = 0; i < 20; i++)
        await createStorageFile({ data: { organizationId, size: MAX_INT } });
      expect(LIMIT - 20 * MAX_INT).toBe(20);
    };

    it('allows an upload that reaches the limit exactly and blocks one byte more, before touching S3', async () => {
      const { organization, user } = await createOrgWithUser();
      await fillNearLimit(organization.id);
      const params = {
        folder: 'documents',
        userId: user.id,
        organizationId: organization.id,
      };

      await expect(
        useCase.execute({ ...params, file: file('over.pdf', 21) }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.storage.trialLimit',
      });
      expect(s3.send).not.toHaveBeenCalled();

      await expect(
        useCase.execute({ ...params, file: file('fits.pdf', 20) }),
      ).resolves.toMatchObject({ size: 20 });
    });

    it('does not apply to an organization with a Stripe subscription', async () => {
      const { organization, user } = await createOrgWithUser();
      await fillNearLimit(organization.id);
      await createSubscription({
        data: {
          organizationId: organization.id,
          providerSubscriptionId: 'sub_test_123',
        },
      });

      await expect(
        useCase.execute({
          file: file('big.pdf', 1_000_000),
          folder: 'documents',
          userId: user.id,
          organizationId: organization.id,
        }),
      ).resolves.toMatchObject({ size: 1_000_000 });
    });

    it("another organization's usage does not count", async () => {
      const full = await createOrgWithUser();
      await fillNearLimit(full.organization.id);
      const { organization, user } = await createOrgWithUser();

      await expect(
        useCase.execute({
          file: file('a.pdf', 1_000_000),
          folder: 'documents',
          userId: user.id,
          organizationId: organization.id,
        }),
      ).resolves.toMatchObject({ size: 1_000_000 });
    });
  });
});
