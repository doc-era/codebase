import { existsSync, promises as fs } from 'fs';
import * as path from 'path';
import { Readable } from 'stream';
import { S3Client } from '@aws-sdk/client-s3';
import { ConfigService } from '@nestjs/config';
import { GetFileUseCase } from './getFile.useCase';

describe('GetFileUseCase', () => {
  const config = {
    getOrThrow: () => 'bucket',
  } as unknown as ConfigService;

  const s3Returning = (body: Readable | undefined) =>
    ({
      send: jest.fn().mockResolvedValue({ Body: body }),
    }) as unknown as S3Client;

  it('returns the object as a buffer', async () => {
    const useCase = new GetFileUseCase(
      s3Returning(Readable.from([Buffer.from('ab'), Buffer.from('cd')])),
      config,
    );

    await expect(useCase.execute({ key: 'k' })).resolves.toEqual(
      Buffer.from('abcd'),
    );
  });

  describe('downloadToTempFile', () => {
    it('streams the object to a temp file that cleanup removes', async () => {
      const useCase = new GetFileUseCase(
        s3Returning(
          Readable.from([Buffer.from('hello '), Buffer.from('world')]),
        ),
        config,
      );

      const file = await useCase.downloadToTempFile('k', { extension: '.pdf' });

      expect(path.extname(file.path)).toBe('.pdf');
      await expect(fs.readFile(file.path, 'utf-8')).resolves.toBe(
        'hello world',
      );

      await file.cleanup();
      expect(existsSync(file.path)).toBe(false);
      expect(existsSync(path.dirname(file.path))).toBe(false);
    });

    it('gives each download its own directory', async () => {
      const useCase = new GetFileUseCase(
        {
          send: jest
            .fn()
            .mockImplementation(async () => ({ Body: Readable.from(['x']) })),
        } as unknown as S3Client,
        config,
      );

      const [a, b] = await Promise.all([
        useCase.downloadToTempFile('k'),
        useCase.downloadToTempFile('k'),
      ]);

      expect(a.path).not.toBe(b.path);
      await Promise.all([a.cleanup(), b.cleanup()]);
    });

    it('removes the temp directory when the download fails', async () => {
      const failing = new Readable({
        read() {
          this.destroy(new Error('connection reset'));
        },
      });
      const useCase = new GetFileUseCase(s3Returning(failing), config);
      const mkdtemp = jest.spyOn(fs, 'mkdtemp');

      await expect(useCase.downloadToTempFile('k')).rejects.toThrow(
        'connection reset',
      );

      const dir = await mkdtemp.mock.results[0].value;
      expect(existsSync(dir)).toBe(false);
      mkdtemp.mockRestore();
    });

    it('fails when S3 returns no body', async () => {
      const useCase = new GetFileUseCase(s3Returning(undefined), config);

      await expect(useCase.downloadToTempFile('k')).rejects.toThrow(
        'No body returned for key: k',
      );
    });
  });
});
