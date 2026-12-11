import { Inject, Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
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
  uploadTooLargeException,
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
  headers: { 'Content-Type': string; 'x-amz-tagging': string };
  expiresIn: number;
};

export const PORTAL_UPLOAD_URL_TTL = 900; // 15 minutes

/**
 * Object tags of portal uploads. Every upload lands under `portal-uploads/`,
 * and documents keep that key after a submit, so a lifecycle rule must not
 * expire by prefix alone. The PUT tags each object `portal-upload=pending`;
 * the submit retags the objects it accepts `portal-upload=committed`. The
 * bucket's lifecycle rule (Task 11) expires only pending ones: uploads that
 * were never submitted.
 */
export const PORTAL_UPLOAD_TAG = 'portal-upload';
export const PORTAL_UPLOAD_PENDING = 'pending';
export const PORTAL_UPLOAD_COMMITTED = 'committed';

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
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.portal.requests.fileTypeNotAccepted',
      );
    }
    if (size > PORTAL_UPLOAD_MAX_BYTES) {
      throw uploadTooLargeException(size);
    }

    const tagging = `${PORTAL_UPLOAD_TAG}=${PORTAL_UPLOAD_PENDING}`;
    const key = `${portalUploadPrefix(session.organizationId, request.id)}${randomUUID()}${type.ext}`;
    const url = await getSignedUrl(
      this.s3Client,
      new PutObjectCommand({
        Bucket: this.configService.getOrThrow<string>('AWS_S3_BUCKET_NAME'),
        Key: key,
        ContentType: mimeType,
        ContentLength: size,
        Tagging: tagging,
      }),
      {
        expiresIn: PORTAL_UPLOAD_URL_TTL,
        // The presigner leaves content-type unsigned by default
        signableHeaders: new Set([
          'content-type',
          'content-length',
          'x-amz-tagging',
        ]),
        // Keep the tag a signed header the browser must send (x-amz-* headers
        // are moved into the query string otherwise)
        unhoistableHeaders: new Set(['x-amz-tagging']),
      },
    );

    return {
      key,
      url,
      headers: { 'Content-Type': mimeType, 'x-amz-tagging': tagging },
      expiresIn: PORTAL_UPLOAD_URL_TTL,
    };
  }
}
