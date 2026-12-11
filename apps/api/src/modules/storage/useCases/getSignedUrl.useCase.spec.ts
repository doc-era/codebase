import { GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { GetSignedUrlUseCase } from './getSignedUrl.useCase';

jest.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: jest.fn(async () => 'https://signed.test/file'),
}));

describe('GetSignedUrlUseCase disposition', () => {
  const useCase = new GetSignedUrlUseCase(
    {
      findByPk: async () => ({ key: 'k', originalFilename: 'a b.pdf' }),
    } as any,
    {} as any,
    { getOrThrow: () => 'bucket' } as any,
  );
  const disposition = () =>
    ((getSignedUrl as jest.Mock).mock.calls.at(-1)[1] as GetObjectCommand).input
      .ResponseContentDisposition;

  it('defaults to inline', async () => {
    await useCase.execute({ storageFileId: 'x' });
    expect(disposition()).toBe('inline; filename="a%20b.pdf"');
  });

  it('maps attachment', async () => {
    const res = await useCase.execute({
      storageFileId: 'x',
      disposition: 'attachment',
    });
    expect(disposition()).toBe('attachment; filename="a%20b.pdf"');
    expect(res).toEqual({ url: 'https://signed.test/file', expiresIn: 900 });
  });
});

describe('GetSignedUrlUseCase missing file', () => {
  it('throws 404 with a catalog code', async () => {
    const useCase = new GetSignedUrlUseCase(
      { findByPk: async () => null } as any,
      {} as any,
      { getOrThrow: () => 'bucket' } as any,
    );
    await expect(useCase.execute({ storageFileId: 'x' })).rejects.toMatchObject(
      {
        status: 404,
        code: 'errors.documents.fileNotFound',
      },
    );
  });
});
