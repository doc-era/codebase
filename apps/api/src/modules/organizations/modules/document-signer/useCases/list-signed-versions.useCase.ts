import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { SignedDocumentVersion } from '../../../../../database/models/signed-document-version.model';
import { Document } from '../../../../../database/models/document.model';

@Injectable()
export class ListSignedVersionsUseCase {
  constructor(
    @InjectModel(SignedDocumentVersion)
    private signedDocumentVersionModel: typeof SignedDocumentVersion,
    @InjectModel(Document)
    private documentModel: typeof Document,
  ) {}

  async execute(organizationId: string, documentId: string) {
    // Verify document exists and belongs to organization
    const document = await this.documentModel.findOne({
      where: {
        id: documentId,
        organizationId,
      },
    });

    if (!document) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.documents.notFound');
    }

    // Find all signed versions for this document
    const signedVersions = await this.signedDocumentVersionModel.findAll({
      where: {
        documentId,
      },
      order: [['createdAt', 'DESC']],
    });

    return {
      data: signedVersions.map((version) => ({
        id: version.id,
        signatureRequestId: version.signatureRequestId,
        documentId: version.documentId,
        originalVersionId: version.originalVersionId,
        storageFileId: version.storageFileId,
        documentHash: version.documentHash,
        visualDocumentHash: version.visualDocumentHash,
        hashAlgorithm: version.hashAlgorithm,
        signaturesCount: version.signaturesCount,
        metadata: version.metadata,
        createdAt: version.createdAt,
      })),
    };
  }
}
