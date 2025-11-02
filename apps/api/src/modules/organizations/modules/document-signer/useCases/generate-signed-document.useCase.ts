import { Injectable, Logger, NotFoundException, Inject } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { createHash, randomUUID } from 'crypto';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { ConfigService } from '@nestjs/config';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { SignatureRequest } from '../../../../../database/models/signature-request.model';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import { Signature } from '../../../../../database/models/signature.model';
import { SignedDocumentVersion } from '../../../../../database/models/signed-document-version.model';
import DocumentVersion from '../../../../../database/models/document-version.model';
import StorageFile from '../../../../../database/models/storage-file.model';
import { GetFileUseCase } from '../../../../storage/useCases/getFile.useCase';
import { SaveFileRecordUseCase } from '../../../../storage/useCases/saveFileRecord.useCase';

import { PdfDigitalSignatureService } from '../services/pdf-digital-signature.service';
import { EmailPasswordSignatureProvider } from '../services/email-password-signature-provider.service';
import { SignatureInfo } from '../services/signature-provider.interface';
import { PdfSignatureRendererService } from '../services/pdf-signature-renderer.service';
import { GetDecryptedCertificateUseCase } from '../../../../users/modules/certificates/useCases/get-decrypted-certificate.useCase';
import { SignatureAuthMethod } from '../../../../../database/models/signature.model';
import * as fs from 'node:fs';
import User from '../../../../../database/models/user.model';

type Params = {
  signatureRequestId: string;
};

type Response = {
  signedDocumentVersion: {
    id: string;
    signatureRequestId: string;
    documentId: string;
    originalVersionId: string;
    storageFileId: string;
    documentHash: string;
    hashAlgorithm: string;
    signaturesCount: number;
  };
};

@Injectable()
export class GenerateSignedDocumentUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(GenerateSignedDocumentUseCase.name);

  constructor(
    @InjectModel(SignatureRequest)
    private readonly signatureRequestModel: typeof SignatureRequest,
    @InjectModel(SignedDocumentVersion)
    private readonly signedDocumentVersionModel: typeof SignedDocumentVersion,
    @InjectModel(DocumentVersion)
    private readonly documentVersionModel: typeof DocumentVersion,
    @Inject('S3_CLIENT') private readonly s3Client: S3Client,
    private readonly configService: ConfigService,
    private readonly getFileUseCase: GetFileUseCase,
    private readonly saveFileRecordUseCase: SaveFileRecordUseCase,
    private readonly pdfSignatureRendererPdfKit: PdfSignatureRendererService,
    private readonly pdfDigitalSignature: PdfDigitalSignatureService,
    private readonly emailPasswordProvider: EmailPasswordSignatureProvider,
    private readonly getDecryptedCertificateUseCase: GetDecryptedCertificateUseCase,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { signatureRequestId } = params;

    this.logger.log(
      `Generating signed document for signature request ${signatureRequestId}`,
    );

    // 1. Fetch signature request with all related data
    const signatureRequest = await this.signatureRequestModel.findOne({
      where: { id: signatureRequestId },
      include: [
        {
          model: SignatureRequestSigner,
          as: 'signers',
          where: { status: 'signed' },
          required: true,
          include: [
            {
              model: Signature,
              as: 'signature',
              required: true,
            },
            {
              model: User,
              as: 'user',
              attributes: ['email'],
              required: false,
            },
          ],
        },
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
      transaction,
    });

    if (!signatureRequest) {
      throw new NotFoundException(
        `Signature request ${signatureRequestId} not found`,
      );
    }

    if (!signatureRequest.documentVersion?.storageFile) {
      throw new NotFoundException(
        `Document version or storage file not found for signature request ${signatureRequestId}`,
      );
    }

    // 2. Download original PDF from storage
    this.logger.log(
      `Downloading original PDF: ${signatureRequest.documentVersion.storageFile.key}`,
    );
    const originalPdfBuffer = await this.getFileUseCase.execute({
      key: signatureRequest.documentVersion.storageFile.key,
    });

    // 3. Prepare signature information
    const signatureInfos: SignatureInfo[] = signatureRequest.signers
      .filter((signer) => signer.signature)
      .map((signer) => ({
        name: signer.name,
        email: signer.email,
        signedAt: signer.signature!.createdAt,
        authenticationMethod: signer.signature!.authenticationMethod,
        additionalInfo: {
          signerId: signer.id,
          userId: signer.signature!.userId,
          ipAddress: signer.signature!.ipAddress,
          userAgent: signer.signature!.userAgent,
          geolocation: signer.signature!.geolocation,
          signatureMetadata: signer.signature!.metadata,
        },
        position: signer.signaturePageNumber
          ? {
              page: signer.signaturePageNumber,
              x: Number(signer.signaturePositionX!),
              y: Number(signer.signaturePositionY!),
              width: Number(signer.signatureWidth || 200),
              height: Number(signer.signatureHeight || 80),
            }
          : undefined,
      }));

    this.logger.log(
      `Adding ${signatureInfos.length} signatures to PDF document`,
    );

    // 4. Create a temporary hash for the signature rendering (will be replaced with final hash)
    const tempHash = 'Calculando hash final...';

    // 5. Add signatures to PDF using PDFKit (creates a new signature page)
    const signedPdfBuffer =
      await this.pdfSignatureRendererPdfKit.addSignaturesToPdf(
        originalPdfBuffer,
        {
          signatures: signatureInfos,
          provider: this.emailPasswordProvider,
          documentHash: tempHash,
        },
      );

    // 6. Calculate SHA-256 hash of the final signed document
    const documentHash = createHash('sha256')
      .update(signedPdfBuffer)
      .digest('hex');

    this.logger.log(`Calculated document hash: ${documentHash}`);

    // 7. Re-render PDF with the actual hash
    const pdfWithVisualSignatures =
      await this.pdfSignatureRendererPdfKit.addSignaturesToPdf(
        originalPdfBuffer,
        {
          signatures: signatureInfos,
          provider: this.emailPasswordProvider,
          documentHash: documentHash,
        },
      );

    // 8. Apply digital signature to the PDF (cryptographic signature)
    this.logger.log('Applying digital cryptographic signature to PDF');

    // Collect user certificates if any signature uses CERTIFICATE method
    const certificateSignatures = signatureRequest.signers.filter(
      (signer) =>
        signer.signature &&
        signer.signature.authenticationMethod ===
          SignatureAuthMethod.CERTIFICATE &&
        signer.signature.certificateId,
    );

    let finalSignedPdfBuffer: Buffer = pdfWithVisualSignatures;

    if (certificateSignatures.length > 0) {
      // Sign with user certificates sequentially
      this.logger.log(
        `Found ${certificateSignatures.length} signatures with user certificates`,
      );

      for (const certSigner of certificateSignatures) {
        console.log('AQUIIIII');
        const certificateId = certSigner.signature!.certificateId!;
        const userId = certSigner.signature!.userId!;

        this.logger.log(
          `Fetching certificate ${certificateId} for user ${userId}`,
        );
        const certificateData =
          await this.getDecryptedCertificateUseCase.execute({
            userId,
            certificateId,
          });

        this.logger.log(
          `Signing PDF with user certificate for ${certSigner.name}`,
        );
        finalSignedPdfBuffer = await this.pdfDigitalSignature.signPdf(
          finalSignedPdfBuffer,
          {
            certificateBuffer: certificateData.certificateBuffer,
            password: certificateData.password,
            signerName: certSigner.name,
            signerEmail: certSigner.user?.email,
          },
        );

        this.logger.log(
          `✅ Successfully signed with certificate for ${certSigner.name}`,
        );
      }
    } else {
      // No certificate signatures, use platform certificate
      this.logger.log('No user certificates, using platform certificate');
      finalSignedPdfBuffer = await this.pdfDigitalSignature.signPdf(
        pdfWithVisualSignatures,
      );
    }

    // 9. Calculate final hash of the digitally signed document
    const finalDocumentHash = createHash('sha256')
      .update(finalSignedPdfBuffer)
      .digest('hex');

    this.logger.log(
      `Final digitally signed document hash: ${finalDocumentHash}`,
    );

    // 10. Upload signed PDF to storage
    const signedFileName = `documento-assinado-${signatureRequest.documentId}-${Date.now()}.pdf`;
    this.logger.log(`Uploading signed PDF: ${signedFileName}`);

    // Upload to S3
    const bucketName =
      this.configService.getOrThrow<string>('AWS_S3_BUCKET_NAME');
    const fileExtension = 'pdf';
    const fileName = `${randomUUID()}.${fileExtension}`;
    const key = `signed-documents/${signatureRequest.organizationId}/${fileName}`;

    fs.writeFileSync(
      `/Users/thiagoramireskairala/Documents/Pessoal/shopee/repo/pdfs/${signedFileName}`,
      finalSignedPdfBuffer,
    );

    const putCommand = new PutObjectCommand({
      Bucket: bucketName,
      Key: key,
      Body: finalSignedPdfBuffer,
      ContentType: 'application/pdf',
      ContentLength: finalSignedPdfBuffer.length,
    });

    await this.s3Client.send(putCommand);

    // Save file record to database
    const uploadedFile = await this.saveFileRecordUseCase.execute({
      key,
      originalFilename: signedFileName,
      mimeType: 'application/pdf',
      size: finalSignedPdfBuffer.length,
      folder: 'signed-documents',
      organizationId: signatureRequest.organizationId,
      uploadedBy: null, // System-generated file
      transaction,
    });

    // 11. Create SignedDocumentVersion record
    this.logger.log('Creating SignedDocumentVersion record');
    const signedDocumentVersion = await this.signedDocumentVersionModel.create(
      {
        signatureRequestId: signatureRequest.id,
        documentId: signatureRequest.documentId,
        originalVersionId: signatureRequest.documentVersionId,
        storageFileId: uploadedFile.id,
        documentHash: finalDocumentHash,
        hashAlgorithm: 'sha256',
        signaturesCount: signatureInfos.length,
        metadata: {
          signers: signatureInfos.map((sig) =>
            this.emailPasswordProvider.getSignatureMetadata(sig),
          ),
          generatedAt: new Date().toISOString(),
          originalDocumentHash: createHash('sha256')
            .update(originalPdfBuffer)
            .digest('hex'),
        },
      },
      { transaction },
    );

    this.logger.log(
      `Successfully generated signed document version: ${signedDocumentVersion.id}`,
    );

    return {
      signedDocumentVersion: {
        id: signedDocumentVersion.id,
        signatureRequestId: signedDocumentVersion.signatureRequestId,
        documentId: signedDocumentVersion.documentId,
        originalVersionId: signedDocumentVersion.originalVersionId,
        storageFileId: signedDocumentVersion.storageFileId,
        documentHash: signedDocumentVersion.documentHash,
        hashAlgorithm: signedDocumentVersion.hashAlgorithm,
        signaturesCount: signedDocumentVersion.signaturesCount,
      },
    };
  }
}
