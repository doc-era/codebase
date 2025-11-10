import { Injectable, Inject, Logger } from '@nestjs/common';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { ConfigService } from '@nestjs/config';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { Buffer } from 'buffer';

type Params = {
  key: string;
};

type Response = Buffer;

@Injectable()
export class GetFileUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(GetFileUseCase.name);

  constructor(
    @Inject('S3_CLIENT') private s3Client: S3Client,
    private configService: ConfigService,
  ) {}

  /**
   * Downloads a file from S3 and returns it as a Buffer
   */
  async execute({ key }: Params): Promise<Response> {
    try {
      const bucketName =
        this.configService.getOrThrow<string>('AWS_S3_BUCKET_NAME');

      const command = new GetObjectCommand({
        Bucket: bucketName,
        Key: key,
      });

      this.logger.debug(`Downloading file from S3: ${key}`);
      const response = await this.s3Client.send(command);

      if (!response.Body) {
        throw new Error(`No body returned for key: ${key}`);
      }

      // Convert stream to buffer
      const chunks: Uint8Array[] = [];
      for await (const chunk of response.Body as any) {
        chunks.push(chunk);
      }

      return Buffer.concat(chunks);
    } catch (error) {
      this.logger.error(`Error downloading file from S3: ${error.message}`);
      throw error;
    }
  }
}
