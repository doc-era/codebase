import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../../database/models/document.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import StorageFile from '../../../../../../database/models/storage-file.model';
import User from '../../../../../../database/models/user.model';
import {
  ContentCreatorDto,
  customerAccountCreatorInclude,
  toContentCreator,
} from '../../../../../../shared/utils/content-creator';
import DocumentVersionExistingSignature from '../../../../../../database/models/document-version-existing-signature.model';

type Params = {
  documentId: string;
  organizationId: string;
};

type VersionData = {
  id: string;
  versionNumber: number;
  uploadNotes: string | null;
  createdAt: Date;
  signaturesCount: number;
  uploadedBy: ContentCreatorDto | null;
  storageFile: {
    id: string;
    originalName: string;
    mimeType: string;
    size: number;
  };
};

type Response = {
  versions: VersionData[];
};

@Injectable()
export class ListDocumentVersionsUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentVersion)
    private readonly versionModel: typeof DocumentVersion,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { documentId, organizationId } = params;

    // Validate document exists
    const document = await this.documentModel.findOne({
      where: { id: documentId, organizationId },
      transaction,
    });

    if (!document) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.documents.notFound');
    }

    // Get all versions ordered by version number descending (most recent first)
    const versions = await this.versionModel.findAll({
      where: { documentId },
      include: [
        {
          model: User,
          as: 'uploadedBy',
          attributes: ['id', 'firstName', 'lastName', 'email'],
        },
        customerAccountCreatorInclude('uploadedByCustomerAccount'),
        {
          model: StorageFile,
          as: 'storageFile',
          attributes: ['id', 'originalFilename', 'mimeType', 'size'],
        },
        {
          model: DocumentVersionExistingSignature,
          as: 'existingSignatures',
          attributes: ['id'],
          required: false,
        },
      ],
      order: [['version_number', 'DESC']],
      transaction,
    });

    return {
      versions: versions.map((version) => ({
        id: version.id,
        versionNumber: version.versionNumber,
        uploadNotes: version.uploadNotes,
        createdAt: version.createdAt,
        signaturesCount: version.existingSignatures?.length || 0,
        isPasswordProtected: version.isPasswordProtected,
        uploadedBy: toContentCreator(
          version.uploadedBy,
          version.uploadedByCustomerAccount,
          { withEmail: true },
        ),
        storageFile: {
          id: version.storageFile.id,
          originalName: version.storageFile.originalFilename,
          mimeType: version.storageFile.mimeType,
          size: version.storageFile.size,
        },
      })),
    };
  }
}
