import { Injectable, Inject, Logger } from '@nestjs/common';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { ConfigService } from '@nestjs/config';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { Buffer } from 'buffer';
import { createWriteStream, promises as fs } from 'fs';
import * as os from 'os';
import * as path from 'path';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';

type Params = {
  key: string;
};

type Response = Buffer;

/** A downloaded file on local disk. Call `cleanup` when done with it. */
export type TempFile = {
  path: string;
  cleanup: () => Promise<void>;
};

@Injectable()
export class GetFileUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(GetFileUseCase.name);

  constructor(
    @Inject('S3_CLIENT') private s3Client: S3Client,
    private configService: ConfigService,
  ) {}

  /**
   * Downloads a file from S3 and returns it as a Buffer. The whole object is
   * held in memory: prefer `downloadToTempFile` when a path is enough.
   */
  async execute({ key }: Params): Promise<Response> {
    try {
      const body = await this.getBody(key);

      // Convert stream to buffer
      const chunks: Uint8Array[] = [];
      for await (const chunk of body) {
        chunks.push(chunk);
      }

      return Buffer.concat(chunks);
    } catch (error) {
      this.logger.error(`Error downloading file from S3: ${error.message}`);
      throw error;
    }
  }

  /**
   * Streams a file from S3 into a fresh private temp directory, without
   * holding it in memory. The caller must call `cleanup()` (in a `finally`),
   * which removes the file and its directory.
   */
  async downloadToTempFile(
    key: string,
    options: { extension?: string } = {},
  ): Promise<TempFile> {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'docera-'));
    const cleanup = () => fs.rm(dir, { recursive: true, force: true });
    const filePath = path.join(dir, `file${options.extension ?? ''}`);

    try {
      const body = await this.getBody(key);
      this.logger.debug(`Streaming ${key} to ${filePath}`);
      await pipeline(body, createWriteStream(filePath));
      return { path: filePath, cleanup };
    } catch (error) {
      this.logger.error(`Error downloading file from S3: ${error.message}`);
      await cleanup().catch(() => undefined);
      throw error;
    }
  }

  private async getBody(key: string): Promise<Readable> {
    const bucketName =
      this.configService.getOrThrow<string>('AWS_S3_BUCKET_NAME');

    this.logger.debug(`Downloading file from S3: ${key}`);
    const response = await this.s3Client.send(
      new GetObjectCommand({ Bucket: bucketName, Key: key }),
    );

    if (!response.Body) {
      throw new Error(`No body returned for key: ${key}`);
    }

    // In Node the SDK returns an http.IncomingMessage (a Readable)
    return response.Body as Readable;
  }
}
