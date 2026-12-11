import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { createHash } from 'crypto';
import { SignedDocumentVersion } from '../../../../../database/models/signed-document-version.model';
import { SignatureRequest } from '../../../../../database/models/signature-request.model';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import { Signature } from '../../../../../database/models/signature.model';
import { Document } from '../../../../../database/models/document.model';
import { Organization } from '../../../../../database/models/organization.model';
import { Locale } from '@doc-era/i18n';
import { EmailPasswordSignatureProvider } from '../services/email-password-signature-provider.service';

type Params = {
  visualDocumentHash?: string;
  fileBuffer?: Buffer;
  locale?: Locale;
};

type SignatureInfo = {
  signerName: string;
  signingDate: Date;
  authenticationMethod: string;
};

type Response = {
  documentName: string;
  signedDate: Date;
  visualDocumentHash: string;
  signatures: SignatureInfo[];
  signaturesCount: number;
  organizationName: string | null;
};

@Injectable()
export class ValidateSignedDocumentUseCase {
  constructor(
    @InjectModel(SignedDocumentVersion)
    private readonly signedDocumentVersionModel: typeof SignedDocumentVersion,
    private readonly emailPasswordProvider: EmailPasswordSignatureProvider,
  ) {}

  async execute(params: Params): Promise<Response> {
    const { visualDocumentHash, fileBuffer, locale } = params;

    // Determine which hash to search by
    let whereCondition: { visualDocumentHash?: string; documentHash?: string };
    if (fileBuffer) {
      // When file is uploaded, calculate hash and search by documentHash
      // (the hash of the final signed document)
      const calculatedHash = createHash('sha256')
        .update(fileBuffer)
        .digest('hex');
      whereCondition = { documentHash: calculatedHash };
    } else if (visualDocumentHash) {
      // When hash is provided manually, search by visualDocumentHash
      // (the hash displayed in the document before digital signature)
      whereCondition = { visualDocumentHash };
    } else {
      throw new Error(
        'Either visualDocumentHash or fileBuffer must be provided',
      );
    }

    // Query for signed document version
    const signedVersion = await this.signedDocumentVersionModel.findOne({
      where: whereCondition,
      subQuery: false, // Disable subquery optimization to avoid FROM-clause errors
      include: [
        {
          model: SignatureRequest,
          as: 'signatureRequest',
          required: true,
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
              ],
            },
            {
              // Unscoped: a signature stays verifiable after the organization
              // trashes or purges the document (purged ones are kept exactly
              // for this). Only the name is shown, to someone holding the file.
              model: Document.unscoped(),
              as: 'document',
              required: true,
              include: [
                {
                  model: Organization,
                  as: 'organization',
                  attributes: ['name'],
                },
              ],
            },
          ],
        },
      ],
    });

    if (!signedVersion) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.validateDocumentNotFound',
      );
    }

    // Build response with limited information
    const signatures: SignatureInfo[] =
      signedVersion.signatureRequest.signers.map((signer) => ({
        signerName: signer.name,
        signingDate: signer.signature!.createdAt,
        authenticationMethod: this.emailPasswordProvider.getAuthMethodLabel(
          signer.signature!.authenticationMethod,
          locale,
        ),
      }));

    return {
      documentName: signedVersion.signatureRequest.document.name,
      signedDate: signedVersion.createdAt,
      visualDocumentHash: signedVersion.visualDocumentHash,
      signatures,
      signaturesCount: signedVersion.signaturesCount,
      organizationName:
        signedVersion.signatureRequest.document.organization?.name || null,
    };
  }
}
