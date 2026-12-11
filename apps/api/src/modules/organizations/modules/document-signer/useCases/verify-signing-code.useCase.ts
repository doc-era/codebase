import { Injectable, Logger, Inject, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { ConfigService } from '@nestjs/config';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import * as crypto from 'crypto';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import {
  SignatureAccessCode,
  AccessCodeType,
} from '../../../../../database/models/signature-access-code.model';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import { SignatureRequest } from '../../../../../database/models/signature-request.model';
import { DocumentVersion } from '../../../../../database/models/document-version.model';
import StorageFile from '../../../../../database/models/storage-file.model';
import { checkAccessCodeAttempt } from '../services/access-code-attempts';
import { AppException } from '../../../../../shared/i18n/app.exception';

type Params = {
  token: string;
  code: string;
  ipAddress?: string;
};

type Response = {
  sessionToken: string;
  documentUrl: string;
  documentName: string;
  signerId: string;
  requestId: string;
  canSign: boolean;
  expiresIn: number;
};

@Injectable()
export class VerifySigningCodeUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(VerifySigningCodeUseCase.name);

  constructor(
    @InjectModel(SignatureAccessCode)
    private readonly accessCodeModel: typeof SignatureAccessCode,
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
    @Inject('S3_PRESIGN_CLIENT')
    private readonly s3Client: S3Client,
    private readonly configService: ConfigService,
  ) {}

  public async execute({ token, code, ipAddress }: Params): Promise<Response> {
    // Find signer by access token
    const signer = await this.signerModel.findOne({
      where: {
        accessToken: token,
      },
      include: [
        {
          model: SignatureRequest,
          as: 'signatureRequest',
          include: [
            {
              model: DocumentVersion,
              as: 'documentVersion',
              include: [
                {
                  model: StorageFile,
                  as: 'storageFile',
                },
              ],
            },
          ],
        },
      ],
    });

    if (!signer) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.tokenNotFound',
      );
    }

    // Find the signer's active code (requesting a new code invalidates the
    // previous ones, so there is at most one)
    const accessCodeRecord = await this.accessCodeModel.findOne({
      where: {
        signerId: signer.id,
        codeType: AccessCodeType.SIGNING,
        usedAt: null,
      },
      order: [['createdAt', 'DESC']],
    });

    if (!accessCodeRecord) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.codeInvalidOrUsed',
      );
    }

    // Check if code is expired
    if (new Date() > accessCodeRecord.expiresAt) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.codeExpired',
      );
    }

    // Spends one of the limited attempts; throws on a wrong code
    await checkAccessCodeAttempt(this.accessCodeModel, accessCodeRecord, code);

    // Check if can sign
    if (signer.status === 'signed') {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.alreadySigned',
      );
    }

    if (signer.status === 'declined') {
      throw new AppException(HttpStatus.BAD_REQUEST, 'errors.signing.declined');
    }

    // Generate session token
    const sessionToken = crypto.randomBytes(32).toString('hex');
    const sessionExpiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    // Update access code with session token
    await accessCodeRecord.update({
      usedAt: new Date(),
      sessionToken,
      sessionExpiresAt,
      ipAddress,
    });

    // Get bucket name
    const bucketName =
      this.configService.getOrThrow<string>('AWS_S3_BUCKET_NAME');

    // Generate signed URL for PDF
    const command = new GetObjectCommand({
      Bucket: bucketName,
      Key: signer.signatureRequest.documentVersion.storageFile.key,
      ResponseContentDisposition: `inline; filename="${encodeURIComponent(
        signer.signatureRequest.documentVersion.storageFile.originalFilename ||
          'document.pdf',
      )}"`,
    });

    const urlExpiresIn = 900; // 15 minutes
    const documentUrl = await getSignedUrl(this.s3Client, command, {
      expiresIn: urlExpiresIn,
    });

    this.logger.log(
      `Signing code verified for signer ${signer.id}. Session token generated.`,
    );

    return {
      sessionToken,
      documentUrl,
      documentName:
        signer.signatureRequest.documentVersion.storageFile.originalFilename ||
        'document.pdf',
      signerId: signer.id,
      requestId: signer.signatureRequest.id,
      canSign: signer.status === 'pending',
      expiresIn: 900, // 15 minutes in seconds
    };
  }
}
