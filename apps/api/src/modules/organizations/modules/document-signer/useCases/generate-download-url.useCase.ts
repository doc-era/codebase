import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import { SignatureRequest } from '../../../../../database/models/signature-request.model';
import { SignedDocumentVersion } from '../../../../../database/models/signed-document-version.model';
import StorageFile from '../../../../../database/models/storage-file.model';
import {
  SignatureAccessCode,
  AccessCodeType,
} from '../../../../../database/models/signature-access-code.model';
import { GetSignedUrlUseCase } from '../../../../storage/useCases/getSignedUrl.useCase';
import { AppException } from '../../../../../shared/i18n/app.exception';

type Params = {
  token: string; // sessionToken from verify-code
};

type Response = {
  downloadUrl: string;
  expiresIn: number; // seconds
  fileName: string;
};

/**
 * Use case to generate a signed S3 URL for downloading the signed document
 * Requires a valid session token from verify-download-code
 */
@Injectable()
export class GenerateDownloadUrlUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(GenerateDownloadUrlUseCase.name);

  constructor(
    @InjectModel(SignatureAccessCode)
    private readonly accessCodeModel: typeof SignatureAccessCode,
    @InjectModel(SignedDocumentVersion)
    private readonly signedDocumentVersionModel: typeof SignedDocumentVersion,
    private readonly getSignedUrlUseCase: GetSignedUrlUseCase,
    private readonly sequelize: Sequelize,
  ) {}

  public async execute(
    { token }: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute({ token }, transaction);
      });
    }

    this.logger.log(`Generating download URL for session token`);

    // Find and validate session token
    const sessionTokenRecord = await this.accessCodeModel.findOne({
      where: {
        accessCode: token,
        codeType: AccessCodeType.DOWNLOAD_SESSION,
        expiresAt: { [Op.gte]: new Date() },
        usedAt: null, // Only consider unused session tokens
      },
      include: [
        {
          model: SignatureRequestSigner,
          as: 'signer',
          required: true,
          include: [
            {
              model: SignatureRequest,
              as: 'signatureRequest',
              where: { status: 'completed' },
            },
          ],
        },
      ],
      transaction,
    });

    if (!sessionTokenRecord) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        'errors.signing.downloadSessionInvalid',
      );
    }

    const signer = sessionTokenRecord.signer;

    // Find the signed document version
    const signedDocumentVersion = await this.signedDocumentVersionModel.findOne(
      {
        where: { signatureRequestId: signer.signatureRequestId },
        include: [{ model: StorageFile, as: 'storageFile' }],
        order: [['createdAt', 'DESC']], // Get the latest version
        transaction,
      },
    );

    if (!signedDocumentVersion) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.signedDocumentNotFound',
      );
    }

    // Mark the session token as used for audit purposes
    await sessionTokenRecord.update({ usedAt: new Date() }, { transaction });

    // Generate signed S3 URL using storage module use case
    const { url, expiresIn } = await this.getSignedUrlUseCase.execute({
      storageFileId: signedDocumentVersion.storageFileId,
    });

    this.logger.debug(`Generated download URL for signer ${signer.id}`);

    return {
      downloadUrl: url,
      expiresIn,
      fileName:
        signedDocumentVersion.storageFile.originalFilename || 'document.pdf',
    };
  }
}
