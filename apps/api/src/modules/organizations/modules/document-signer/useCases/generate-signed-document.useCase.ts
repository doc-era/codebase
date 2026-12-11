import { Injectable, Logger, Inject, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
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
import { SignatureRequestDecryptedFile } from '../../../../../database/models/signature-request-decrypted-file.model';
import DocumentVersion from '../../../../../database/models/document-version.model';
import StorageFile from '../../../../../database/models/storage-file.model';
import { Document } from '../../../../../database/models/document.model';
import { GetFileUseCase } from '../../../../storage/useCases/getFile.useCase';
import { SaveFileRecordUseCase } from '../../../../storage/useCases/saveFileRecord.useCase';
import { GetMemberSignatureImageUseCase } from './signature-images/get-member-signature-image.useCase';
import SignatureImage from '../../../../../database/models/signature-image.model';

import { PdfDigitalSignatureService } from '../services/pdf-digital-signature.service';
import { EmailPasswordSignatureProvider } from '../services/email-password-signature-provider.service';
import { SignatureInfo } from '../services/signature-provider.interface';
import { PdfSignatureRendererService } from '../services/pdf-signature-renderer.service';
import { GetDecryptedCertificateUseCase } from '../../../../users/modules/certificates/useCases/get-decrypted-certificate.useCase';
import { SignatureAuthMethod } from '../../../../../database/models/signature.model';
import { SignedDocumentGeneratedPublisher } from '../events/signedDocumentGenerated.publisher';
import User from '../../../../../database/models/user.model';
import Organization from '../../../../../database/models/organization.model';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import BiometricVerification from '../../../../../database/models/biometric-verification.model';
import { Sequelize } from 'sequelize-typescript';
import { ReportDocumentSignedToStripeUseCase } from '../../stripe/useCases/reportDocumentSignedToStripe.useCase';
import { PadesLtvService } from '../services/pades-ltv.service';
import { LTVData } from '../types/revocation.types';
import { SignaturePolicyInfo } from '../types/signature-policy.types';
import { getConfigFlag } from '../../../../../shared/utils/config-flag';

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
    visualDocumentHash: string;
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
    @InjectModel(BiometricVerification)
    private readonly biometricVerificationModel: typeof BiometricVerification,
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    private readonly i18n: I18nService,
    @Inject('S3_CLIENT') private readonly s3Client: S3Client,
    private readonly configService: ConfigService,
    private readonly getFileUseCase: GetFileUseCase,
    private readonly saveFileRecordUseCase: SaveFileRecordUseCase,
    private readonly pdfSignatureRendererPdfKit: PdfSignatureRendererService,
    private readonly pdfDigitalSignature: PdfDigitalSignatureService,
    private readonly emailPasswordProvider: EmailPasswordSignatureProvider,
    private readonly getDecryptedCertificateUseCase: GetDecryptedCertificateUseCase,
    private readonly signedDocumentGeneratedPublisher: SignedDocumentGeneratedPublisher,
    private readonly reportDocumentSignedToStripeUseCase: ReportDocumentSignedToStripeUseCase,
    private readonly padesLtvService: PadesLtvService,
    private readonly sequelize: Sequelize,
    private readonly getMemberSignatureImageUseCase: GetMemberSignatureImageUseCase,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { signatureRequestId } = params;

    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    this.logger.log(
      `Generating signed document for signature request ${signatureRequestId}`,
    );

    // Check if signed document already exists (prevent duplicates from multiple event processing)
    const existingSignedDocument =
      await this.signedDocumentVersionModel.findOne({
        where: { signatureRequestId },
        transaction,
      });

    if (existingSignedDocument) {
      this.logger.warn(
        `Signed document already exists for request ${signatureRequestId}, skipping generation`,
      );
      return {
        signedDocumentVersion: {
          id: existingSignedDocument.id,
          signatureRequestId: existingSignedDocument.signatureRequestId,
          documentId: existingSignedDocument.documentId,
          originalVersionId: existingSignedDocument.originalVersionId,
          storageFileId: existingSignedDocument.storageFileId,
          documentHash: existingSignedDocument.documentHash,
          visualDocumentHash: existingSignedDocument.visualDocumentHash,
          hashAlgorithm: existingSignedDocument.hashAlgorithm,
          signaturesCount: existingSignedDocument.signaturesCount,
        },
      };
    }

    // 1. Fetch signature request with all related data (including ALL signers for notification)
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
              attributes: ['id', 'email', 'cpf'],
              required: false,
              include: [
                {
                  model: OrganizationMember,
                  as: 'organizationMembers',
                  required: false,
                  where: this.sequelize.where(
                    this.sequelize.col(
                      'signers->user->organizationMembers.organization_id',
                    ),
                    this.sequelize.col('SignatureRequest.organization_id'),
                  ),
                  include: [
                    {
                      model: BiometricVerification,
                      as: 'biometricVerification',
                      required: false,
                    },
                  ],
                },
              ],
            },
            {
              model: BiometricVerification,
              as: 'biometricVerification',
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
        {
          model: Document,
          as: 'document',
        },
        {
          model: SignatureRequestDecryptedFile,
          as: 'decryptedFile',
          required: false,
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
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.signatureRequestNotFoundById',
        { id: signatureRequestId },
      );
    }

    // Fetch ALL signers (including those not signed yet) for notification purposes
    const allSigners = await SignatureRequestSigner.findAll({
      where: { signatureRequestId },
      transaction,
    });

    if (!signatureRequest.documentVersion?.storageFile) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.versionStorageNotFound',
        { id: signatureRequestId },
      );
    }

    // 2. Check if document is password-protected and needs decryption
    const isPasswordProtected =
      signatureRequest.documentVersion.isPasswordProtected;
    const hasDecryptedFile = !!signatureRequest.decryptedFile?.storageFile;

    if (isPasswordProtected && !hasDecryptedFile) {
      this.logger.error(
        `Document version ${signatureRequest.documentVersionId} is password-protected but no decrypted file exists. ` +
          `This should have been handled during signature request creation.`,
      );
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.protectedNotDecrypted',
      );
    }

    // Determine which file to use: decrypted if available, otherwise original
    const pdfStorageFile = hasDecryptedFile
      ? signatureRequest.decryptedFile!.storageFile
      : signatureRequest.documentVersion.storageFile;

    if (hasDecryptedFile) {
      this.logger.debug(
        `Using decrypted PDF for password-protected document: ${pdfStorageFile.key}`,
      );
    } else {
      this.logger.debug(`Using original PDF: ${pdfStorageFile.key}`);
    }

    // 3. Download PDF from storage (decrypted or original)
    const originalPdfBuffer = await this.getFileUseCase.execute({
      key: pdfStorageFile.key,
    });

    // 4. Prepare signature information
    const signatureInfos: SignatureInfo[] = await Promise.all(
      signatureRequest.signers
        .filter((signer) => signer.signature)
        .map(async (signer) => {
          // Determine biometric source: external signer OR internal user's org member
          // Get biometric data from the included relations
          let biometricData = null;
          if (signer.biometricVerification) {
            // External signer: use SignatureRequestSigner.biometricVerification
            biometricData = signer.biometricVerification;
          } else if (
            signer.user?.organizationMembers?.[0]?.biometricVerification
          ) {
            // Internal user: use OrganizationMember.biometricVerification
            biometricData =
              signer.user.organizationMembers[0].biometricVerification;
          }

          biometricData = await this.biometricVerificationModel.findByPk(
            biometricData?.id,
            {
              transaction,
            },
          );

          // Try to get signature image for internal members or external signers
          let signatureImageBuffer: Buffer | undefined = undefined;

          // For internal members
          if (signer.userId && signer.user?.organizationMembers?.[0]) {
            try {
              const memberId = signer.user.organizationMembers[0].id;
              const signatureImage =
                await this.getMemberSignatureImageUseCase.execute(
                  {
                    organizationId: signatureRequest.organizationId,
                    memberId,
                  },
                  transaction,
                );

              if (signatureImage?.storageFile) {
                // Download image from S3
                signatureImageBuffer = await this.getFileUseCase.execute({
                  key: signatureImage.storageFile.key,
                });
                this.logger.debug(
                  `Loaded signature image for member ${memberId}`,
                );
              }
            } catch (error) {
              // Log but don't fail - fallback to text signature
              this.logger.warn(
                `Failed to load signature image for signer ${signer.id}: ${error.message}`,
              );
            }
          }
          // For external signers
          else if (signer.isExternal && signer.signatureImageId) {
            try {
              const signatureImage = await SignatureImage.findByPk(
                signer.signatureImageId,
                {
                  include: [
                    {
                      model: StorageFile,
                      as: 'storageFile',
                    },
                  ],
                  transaction,
                },
              );

              if (signatureImage?.storageFile) {
                // Download image from S3
                signatureImageBuffer = await this.getFileUseCase.execute({
                  key: signatureImage.storageFile.key,
                });
                this.logger.debug(
                  `Loaded signature image for external signer ${signer.id}`,
                );
              }
            } catch (error) {
              // Log but don't fail - fallback to text signature
              this.logger.warn(
                `Failed to load signature image for external signer ${signer.id}: ${error.message}`,
              );
            }
          }

          // Get CPF: from user table for internal users, or from signature additionalValidation for external users
          let cpf: string | null = null;
          if (signer.userId && signer.user?.cpf) {
            // Internal user: get CPF from user table
            cpf = signer.user.cpf;
          } else if (signer.signature!.additionalValidation?.cpf) {
            // External user: get CPF from signature additionalValidation
            cpf = signer.signature!.additionalValidation.cpf as string;
          }

          return {
            name: signer.name,
            email: signer.email,
            signedAt: signer.signature!.createdAt,
            authenticationMethod: signer.signature!.authenticationMethod,
            signatureImageBuffer,
            additionalInfo: {
              signerId: signer.id,
              userId: signer.signature!.userId,
              ipAddress: signer.signature!.ipAddress,
              userAgent: signer.signature!.userAgent,
              geolocation: signer.signature!.geolocation,
              signatureMetadata: signer.signature!.metadata,
              cpf,
              // Company client signed by its representative (client portal)
              representation: representationOf(
                signer.signature!.additionalValidation,
              ),
              // The portal account that signed ("Conta do portal")
              portalAccountEmail: portalAccountEmailOf(
                signer.signature!.authenticationMethod,
                signer.signature!.metadata,
              ),
              label: signer.label || null,
              biometricVerification: biometricData
                ? {
                    similarityScore: biometricData.similarityScore,
                    confidenceScore: biometricData.confidenceScore,
                    isMatch: biometricData.isMatch,
                    verificationStatus: biometricData.verificationStatus,
                    createdAt: biometricData.createdAt,
                    ipAddress: biometricData.ipAddress,
                    userAgent: biometricData.userAgent,
                  }
                : null,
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
          };
        }),
    );

    this.logger.debug(
      `Adding ${signatureInfos.length} signatures to PDF document`,
    );

    // The signed PDF is always in the organization's language and time zone,
    // whichever signer signs last (signers may each have their own language).
    const locale = await this.i18n.localeForOrganization(
      signatureRequest.organizationId,
      transaction,
    );
    const organization = await this.organizationModel.findByPk(
      signatureRequest.organizationId,
      { attributes: ['id', 'timezone'], transaction },
    );
    const timeZone = organization?.timezone || 'America/Sao_Paulo';

    // 5. Create a temporary hash for the signature rendering (will be replaced with final hash)
    const tempHash = 'Calculando hash final...';

    // 6. Add signatures to PDF using PDFKit (creates a new signature page)
    const signedPdfBuffer =
      await this.pdfSignatureRendererPdfKit.addSignaturesToPdf(
        originalPdfBuffer,
        {
          signatures: signatureInfos,
          provider: this.emailPasswordProvider,
          locale,
          timeZone,
          documentHash: tempHash,
          signatureRequestCreatedAt: signatureRequest.createdAt,
          frontendUrl: this.configService.get<string>('FRONTEND_URL'),
        },
      );

    // 7. Calculate SHA-256 hash of the PDF with visual signatures (this will be displayed)
    const visualDocumentHash = createHash('sha256')
      .update(signedPdfBuffer)
      .digest('hex');

    this.logger.debug(`Calculated visual document hash: ${visualDocumentHash}`);

    // 8. Re-render PDF with the actual hash
    const pdfWithVisualSignatures =
      await this.pdfSignatureRendererPdfKit.addSignaturesToPdf(
        originalPdfBuffer,
        {
          signatures: signatureInfos,
          provider: this.emailPasswordProvider,
          locale,
          timeZone,
          documentHash: visualDocumentHash,
          signatureRequestCreatedAt: signatureRequest.createdAt,
          frontendUrl: this.configService.get<string>('FRONTEND_URL'),
        },
      );

    // 9. Apply digital signature to the PDF (cryptographic signature)
    this.logger.debug('Applying digital cryptographic signature to PDF');

    // Collect user certificates if any signature uses CERTIFICATE method
    const certificateSignatures = signatureRequest.signers.filter(
      (signer) =>
        signer.signature &&
        signer.signature.authenticationMethod ===
          SignatureAuthMethod.CERTIFICATE &&
        signer.signature.certificateId,
    );

    let finalSignedPdfBuffer: Buffer = pdfWithVisualSignatures;

    // Array to collect LTV data for PAdES-LTV
    const ltvDataArray: LTVData[] = [];
    // Array to collect signature policy information
    const signaturePolicies: SignaturePolicyInfo[] = [];

    // const pdfDoc = await PDFDocument.load(finalSignedPdfBuffer);
    // let signers: P12Signer[] = [];

    if (certificateSignatures.length > 0) {
      // Sign with user certificates sequentially
      this.logger.debug(
        `Found ${certificateSignatures.length} signatures with user certificates`,
      );

      for (const certSigner of certificateSignatures) {
        const certificateId = certSigner.signature!.certificateId!;
        const userId = certSigner.signature!.userId!;

        this.logger.debug(
          `Fetching certificate ${certificateId} for user ${userId}`,
        );
        const certificateData =
          await this.getDecryptedCertificateUseCase.execute({
            userId,
            certificateId,
          });

        this.logger.debug(
          `Signing PDF with user certificate for ${certSigner.name}`,
        );
        const userSignResult = await this.pdfDigitalSignature.signPdf(
          finalSignedPdfBuffer,
          {
            certificateBuffer: certificateData.certificateBuffer,
            password: certificateData.password,
            signerName: certSigner.name,
            signerEmail: certSigner.user?.email,
          },
          locale,
        );

        finalSignedPdfBuffer = userSignResult.signedPdf;

        // Collect LTV data for this signature
        ltvDataArray.push({
          certificateChain: userSignResult.certificateChain,
          revocationStatus: userSignResult.revocationStatus,
          signatureFieldName: userSignResult.signatureFieldName,
          signatureContents: userSignResult.signatureContents,
        });

        // Collect signature policy information
        signaturePolicies.push(userSignResult.signaturePolicy);

        this.logger.debug(
          `✅ Successfully signed with certificate for ${certSigner.name} ` +
            `(revocation checked via ${userSignResult.revocationStatus.method.toUpperCase()}, ` +
            `policy: ${userSignResult.signaturePolicy.type})`,
        );
      }
    }

    // Sign with platform certificate
    const platformSignResult = await this.pdfDigitalSignature.signPdf(
      finalSignedPdfBuffer,
      undefined,
      locale,
    );
    finalSignedPdfBuffer = platformSignResult.signedPdf;

    // Collect LTV data for platform signature
    ltvDataArray.push({
      certificateChain: platformSignResult.certificateChain,
      revocationStatus: platformSignResult.revocationStatus,
      signatureFieldName: platformSignResult.signatureFieldName,
      signatureContents: platformSignResult.signatureContents,
    });

    // Collect signature policy information for platform
    signaturePolicies.push(platformSignResult.signaturePolicy);

    this.logger.debug(
      `✅ Signed with platform certificate (revocation checked via ${platformSignResult.revocationStatus.method.toUpperCase()}, ` +
        `policy: ${platformSignResult.signaturePolicy.type})`,
    );

    // 10. Apply PAdES-LTV if enabled
    const enablePadesLtv = getConfigFlag(
      this.configService,
      'ENABLE_PADES_LTV',
      false,
    );

    if (enablePadesLtv && ltvDataArray.length > 0) {
      this.logger.debug(
        `Applying PAdES-LTV to PDF with ${ltvDataArray.length} signature(s)`,
      );

      try {
        finalSignedPdfBuffer = await this.padesLtvService.addLtvToPdf(
          finalSignedPdfBuffer,
          ltvDataArray,
        );
        this.logger.debug('✅ PAdES-LTV information added successfully');
      } catch (error) {
        this.logger.error('Failed to add PAdES-LTV information', error);
        // Continue without LTV - not critical for basic signature validity
        this.logger.warn('Continuing without LTV information');
      }
    } else {
      if (!enablePadesLtv) {
        this.logger.debug('PAdES-LTV is disabled (ENABLE_PADES_LTV=false)');
      }
    }

    // 11. Calculate final hash of the digitally signed document
    const finalDocumentHash = createHash('sha256')
      .update(finalSignedPdfBuffer)
      .digest('hex');

    this.logger.debug(
      `Final digitally signed document hash: ${finalDocumentHash}`,
    );

    // 12. Upload signed PDF to storage
    const signedFileName = `${this.i18n.t(locale, 'pdf.fileName.signedPrefix')}-${signatureRequest.documentId}-${Date.now()}.pdf`;
    this.logger.debug(`Uploading signed PDF: ${signedFileName}`);

    // Upload to S3
    const bucketName =
      this.configService.getOrThrow<string>('AWS_S3_BUCKET_NAME');
    const fileExtension = 'pdf';
    const fileName = `${randomUUID()}.${fileExtension}`;
    const key = `signed-documents/${signatureRequest.organizationId}/${fileName}`;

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

    // 13. Create SignedDocumentVersion record
    this.logger.debug('Creating SignedDocumentVersion record');
    const signedDocumentVersion = await this.signedDocumentVersionModel.create(
      {
        signatureRequestId: signatureRequest.id,
        documentId: signatureRequest.documentId,
        originalVersionId: signatureRequest.documentVersionId,
        storageFileId: uploadedFile.id,
        documentHash: finalDocumentHash,
        visualDocumentHash: visualDocumentHash,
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
          signaturePolicies: signaturePolicies.map((policy) => ({
            type: policy.type,
            oid: policy.oid,
            description: policy.description,
            appliedAt: policy.appliedAt.toISOString(),
            requirements: policy.requirements,
          })),
        },
      },
      { transaction },
    );

    this.logger.debug(
      `Successfully generated signed document version: ${signedDocumentVersion.id}`,
    );

    this.logger.debug(
      `Publishing signed-document.generated event for request ${signatureRequestId}`,
    );

    await this.signedDocumentGeneratedPublisher.execute(
      {
        signatureRequestId: signatureRequest.id,
        signedDocumentVersionId: signedDocumentVersion.id,
        organizationId: signatureRequest.organizationId,
        documentId: signatureRequest.documentId,
        documentName: signatureRequest.document.name,
        signers: allSigners.map((signer) => ({
          id: signer.id,
          email: signer.email,
          name: signer.name,
          isExternal: signer.isExternal,
        })),
      },
      transaction,
    );

    await this.reportDocumentSignedToStripeUseCase.execute({
      organizationId: signatureRequest.organizationId,
    });

    return {
      signedDocumentVersion: {
        id: signedDocumentVersion.id,
        signatureRequestId: signedDocumentVersion.signatureRequestId,
        documentId: signedDocumentVersion.documentId,
        originalVersionId: signedDocumentVersion.originalVersionId,
        storageFileId: signedDocumentVersion.storageFileId,
        documentHash: signedDocumentVersion.documentHash,
        visualDocumentHash: signedDocumentVersion.visualDocumentHash,
        hashAlgorithm: signedDocumentVersion.hashAlgorithm,
        signaturesCount: signedDocumentVersion.signaturesCount,
      },
    };
  }
}

/**
 * Email of the client portal account that signed (recorded at sign time),
 * for portal session signatures only; null otherwise.
 */
function portalAccountEmailOf(
  authenticationMethod: string,
  metadata: Record<string, unknown> | null | undefined,
): string | null {
  if (authenticationMethod !== SignatureAuthMethod.PORTAL_SESSION) return null;
  const email = metadata?.accountEmail;
  return typeof email === 'string' && email ? email : null;
}

/**
 * "<representativeName> em nome de <onBehalfOf>" evidence recorded when a
 * company client signs through its representative; null otherwise.
 */
function representationOf(
  additionalValidation: Record<string, unknown> | null | undefined,
): { representativeName: string; onBehalfOf: string } | null {
  const onBehalfOf = additionalValidation?.onBehalfOf;
  const representativeName = additionalValidation?.representativeName;
  if (typeof onBehalfOf !== 'string' || !onBehalfOf) return null;
  return {
    representativeName:
      typeof representativeName === 'string' ? representativeName : '',
    onBehalfOf,
  };
}
