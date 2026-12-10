import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'crypto';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import type { PortalSession } from '../auth/portal-jwt.strategy';
import {
  assertAcceptsUploads,
  findPortalRequestOrFail,
} from './portal-request-access';
import {
  ALLOWED_UPLOAD_TYPES,
  PORTAL_UPLOAD_MAX_BYTES,
  uploadSizeMessage,
} from './upload-content-check';

type Params = {
  session: PortalSession;
  requestId: string;
  filename: string;
  mimeType: string;
  size: number;
};

type Response = {
  key: string;
  url: string;
  headers: { 'Content-Type': string };
  expiresIn: number;
};

export const PORTAL_UPLOAD_URL_TTL = 900; // 15 minutes

/** Prefix of every object a portal client uploads. */
export const portalUploadPrefix = (organizationId: string, requestId: string) =>
  `portal-uploads/${organizationId}/${requestId}/`;

/**
 * Presigned PUT for one file of a pending request. The key is generated here
 * (never from the file name) and the declared type and size are signed, so
 * S3 refuses a PUT with another Content-Type or length. The submit still
 * checks the stored object's content.
 */
@Injectable()
export class CreatePortalUploadUrlUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    @Inject('S3_PRESIGN_CLIENT') private readonly s3Client: S3Client,
    private readonly configService: ConfigService,
  ) {}

  public async execute({
    session,
    requestId,
    mimeType,
    size,
  }: Params): Promise<Response> {
    const request = await findPortalRequestOrFail(session, requestId);
    assertAcceptsUploads(request);

    const type = Object.prototype.hasOwnProperty.call(
      ALLOWED_UPLOAD_TYPES,
      mimeType,
    )
      ? ALLOWED_UPLOAD_TYPES[mimeType]
      : undefined;
    if (!type) {
      throw new BadRequestException('Tipo de arquivo não aceito');
    }
    if (size > PORTAL_UPLOAD_MAX_BYTES) {
      throw new BadRequestException(uploadSizeMessage(size));
    }

    const key = `${portalUploadPrefix(session.organizationId, request.id)}${randomUUID()}${type.ext}`;
    const url = await getSignedUrl(
      this.s3Client,
      new PutObjectCommand({
        Bucket: this.configService.getOrThrow<string>('AWS_S3_BUCKET_NAME'),
        Key: key,
        ContentType: mimeType,
        ContentLength: size,
      }),
      {
        expiresIn: PORTAL_UPLOAD_URL_TTL,
        // The presigner leaves content-type unsigned by default
        signableHeaders: new Set(['content-type', 'content-length']),
      },
    );

    return {
      key,
      url,
      headers: { 'Content-Type': mimeType },
      expiresIn: PORTAL_UPLOAD_URL_TTL,
    };
  }
}
