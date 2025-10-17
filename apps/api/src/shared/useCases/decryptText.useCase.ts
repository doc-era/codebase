import { Injectable, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { Buffer } from 'buffer';
import { IUseCase } from './use_case.interface';

type Params = string;
type Response = string;

@Injectable()
export class DecryptTextUseCase implements IUseCase<Params, Response> {
  private readonly algorithm = 'aes-256-gcm';
  private readonly key: Buffer;

  constructor(private readonly configService: ConfigService) {
    const encryptionKey =
      this.configService.getOrThrow<string>('ENCRYPTION_KEY');

    // Encryption key must be 32 bytes (64 hex characters) for AES-256
    if (encryptionKey.length !== 64) {
      throw new Error('ENCRYPTION_KEY must be 64 hex characters (32 bytes)');
    }
    this.key = Buffer.from(encryptionKey, 'hex');
  }

  public async execute(encryptedText: Params): Promise<Response> {
    try {
      // Parse format: iv:encryptedData:authTag
      const parts = encryptedText.split(':');
      if (parts.length !== 3) {
        throw new BadRequestException('Invalid encrypted text format');
      }

      const [ivHex, encryptedData, authTagHex] = parts;

      // Convert from hex to buffers
      const iv = Buffer.from(ivHex, 'hex');
      const authTag = Buffer.from(authTagHex, 'hex');

      // Create decipher
      const decipher = crypto.createDecipheriv(this.algorithm, this.key, iv);
      decipher.setAuthTag(authTag);

      // Decrypt the text
      let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      return decrypted;
    } catch (error) {
      throw new BadRequestException('Failed to decrypt text: ' + error.message);
    }
  }
}
