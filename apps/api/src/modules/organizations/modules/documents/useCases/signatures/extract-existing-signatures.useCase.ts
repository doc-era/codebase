import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import { PdfSignatureExtractorService } from '../../../document-signer/services/pdf-signature-extractor.service';
import { GetFileUseCase } from '../../../../../storage/useCases/getFile.useCase';
import { DocumentVersionExistingSignature } from '../../../../../../database/models/document-version-existing-signature.model';
import { StorageFile } from '../../../../../../database/models/storage-file.model';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';

type Params = {
  documentVersionId: string;
  storageFileId: string;
  organizationId: string;
};

type Response = {
  signaturesFound: number;
  signaturesSaved: number;
  errors: string[];
};

/**
 * Use case for extracting existing digital signatures from a PDF document version
 * and storing them in the database for future reference
 */
@Injectable()
export class ExtractExistingSignaturesUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(ExtractExistingSignaturesUseCase.name);

  constructor(
    private readonly pdfSignatureExtractorService: PdfSignatureExtractorService,
    private readonly getFileUseCase: GetFileUseCase,
    @InjectModel(StorageFile)
    private readonly storageFileModel: typeof StorageFile,
    @InjectModel(DocumentVersionExistingSignature)
    private readonly signatureModel: typeof DocumentVersionExistingSignature,
    private readonly sequelize: Sequelize,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const { documentVersionId, storageFileId, organizationId } = params;

    this.logger.log(
      `Extracting signatures from document version ${documentVersionId}`,
    );

    const errors: string[] = [];

    // Get storage file info to retrieve the S3 key
    const storageFile = await this.storageFileModel.findByPk(storageFileId, {
      transaction,
    });

    if (!storageFile) {
      const error = `Storage file ${storageFileId} not found`;
      this.logger.error(error);
      return {
        signaturesFound: 0,
        signaturesSaved: 0,
        errors: [error],
      };
    }

    // Check if it's a PDF
    if (storageFile.mimeType !== 'application/pdf') {
      this.logger.debug(
        `Skipping signature extraction - file is not a PDF (${storageFile.mimeType})`,
      );
      return {
        signaturesFound: 0,
        signaturesSaved: 0,
        errors: [],
      };
    }

    // Download the PDF from storage
    const pdfBuffer = await this.getFileUseCase.execute({
      key: storageFile.key,
    });

    // Extract signatures using the PDF signature extractor service
    const signatures =
      await this.pdfSignatureExtractorService.extractSignatures(pdfBuffer);

    if (signatures.length === 0) {
      this.logger.debug('No signatures found in PDF');
      return {
        signaturesFound: 0,
        signaturesSaved: 0,
        errors: [],
      };
    }

    this.logger.debug(`Found ${signatures.length} signature(s) in PDF`);

    // Save all signatures to database
    let savedCount = 0;
    for (const signature of signatures) {
      await this.signatureModel.create(
        {
          documentVersionId,
          signerName: signature.signerName,
          signerOrganization: signature.signerOrganization,
          signingTime: signature.signingTime,
          certificateIssuer: signature.certificateIssuer,
          certificateSerialNumber: signature.certificateSerialNumber,
          certificateValidFrom: signature.certificateValidFrom,
          certificateValidTo: signature.certificateValidTo,
          signatureReason: signature.signatureReason,
          signatureLocation: signature.signatureLocation,
          signatureContactInfo: signature.signatureContactInfo,
          signatureFieldName: signature.signatureFieldName,
          metadata: signature.metadata,
          extractionError: signature.extractionError,
        },
        { transaction },
      );

      savedCount++;
    }

    this.logger.debug(
      `Successfully saved ${savedCount}/${signatures.length} signature(s)`,
    );

    return {
      signaturesFound: signatures.length,
      signaturesSaved: savedCount,
      errors,
    };
  }
}
