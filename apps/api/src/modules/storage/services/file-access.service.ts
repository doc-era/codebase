import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Document from '../../../database/models/document.model';
import DocumentFolder from '../../../database/models/document-folder.model';
import DocumentVersion from '../../../database/models/document-version.model';
import OrganizationMember from '../../../database/models/organization-member.model';
import OrganizationMemberSignatureImage from '../../../database/models/organization-member-signature-image.model';
import SignatureImage from '../../../database/models/signature-image.model';
import SignatureRequest from '../../../database/models/signature-request.model';
import SignatureRequestDecryptedFile from '../../../database/models/signature-request-decrypted-file.model';
import SignatureRequestSigner from '../../../database/models/signature-request-signer.model';
import SignedDocumentVersion from '../../../database/models/signed-document-version.model';
import {
  DocumentVisibility,
  departmentIdsOf,
  departmentsInclude,
} from '../../../shared/utils/document-visibility';

export type FileOwner =
  | {
      kind: 'document';
      organizationId: string;
      documentId: string;
      documentName: string;
      /** Which file of the document: an uploaded version, the signed copy, or the unlocked copy. */
      source: 'version' | 'signed' | 'decrypted';
      versionNumber?: number;
    }
  | {
      kind: 'signature_image';
      organizationId: string;
      signatureImageId: string;
    };

/**
 * Decides whether a user may open a stored file, by finding what the file
 * belongs to. Documents follow the documents-page visibility rule (plus anyone
 * asked to sign them); signature images are visible inside their
 * organization. Anything else (identity-check photos, orphan files) is not
 * served through file links.
 */
@Injectable()
export class FileAccessService {
  constructor(
    @InjectModel(DocumentVersion)
    private readonly versionModel: typeof DocumentVersion,
    @InjectModel(Document) private readonly documentModel: typeof Document,
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
    @InjectModel(SignedDocumentVersion)
    private readonly signedModel: typeof SignedDocumentVersion,
    @InjectModel(SignatureRequestDecryptedFile)
    private readonly decryptedModel: typeof SignatureRequestDecryptedFile,
    @InjectModel(SignatureRequest)
    private readonly requestModel: typeof SignatureRequest,
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
    @InjectModel(SignatureImage)
    private readonly imageModel: typeof SignatureImage,
    @InjectModel(OrganizationMemberSignatureImage)
    private readonly memberImageModel: typeof OrganizationMemberSignatureImage,
  ) {}

  /** What the file belongs to, if `userId` may open it; otherwise null. */
  async ownerIfAllowed(
    storageFileId: string,
    userId: string,
  ): Promise<FileOwner | null> {
    const doc = await this.documentOf(storageFileId);
    if (doc) {
      return (await this.canSeeDocument(doc.document, userId))
        ? doc.owner
        : null;
    }
    return this.signatureImageOwner(storageFileId, userId);
  }

  private async documentOf(storageFileId: string) {
    let documentId: string | null = null;
    let source: 'version' | 'signed' | 'decrypted' = 'version';
    let versionNumber: number | undefined;

    const version = await this.versionModel.findOne({
      where: { storageFileId },
      attributes: ['id', 'documentId', 'versionNumber'],
    });
    if (version) {
      documentId = version.documentId;
      versionNumber = version.versionNumber;
    } else {
      const signed = await this.signedModel.findOne({
        where: { storageFileId },
        attributes: ['id', 'documentId'],
      });
      if (signed) {
        documentId = signed.documentId;
        source = 'signed';
      } else {
        const decrypted = await this.decryptedModel.findOne({
          where: { storageFileId },
          attributes: ['id', 'signatureRequestId'],
        });
        if (decrypted) {
          const request = await this.requestModel.findByPk(
            decrypted.signatureRequestId,
            {
              attributes: ['id', 'documentId'],
            },
          );
          documentId = request?.documentId ?? null;
          source = 'decrypted';
        }
      }
    }
    if (!documentId) return null;

    // Deleted documents are not served (default scope hides them).
    const document = await this.documentModel.findByPk(documentId, {
      include: [departmentsInclude()],
    });
    if (!document) return null;
    const owner: FileOwner = {
      kind: 'document',
      organizationId: document.organizationId,
      documentId: document.id,
      documentName: document.name,
      source,
      versionNumber,
    };
    return { document, owner };
  }

  private async canSeeDocument(document: Document, userId: string) {
    const [member, folders] = await Promise.all([
      this.memberModel.findOne({
        where: { organizationId: document.organizationId, userId },
        include: [departmentsInclude()],
      }),
      // Unscoped: deleted ancestor folders still restrict what sat inside them.
      this.folderModel.unscoped().findAll({
        where: { organizationId: document.organizationId },
        attributes: ['id', 'parentFolderId'],
        include: [departmentsInclude()],
      }),
    ]);
    if (!member) return false;

    const visibility = new DocumentVisibility(
      new Set(departmentIdsOf(member)),
      new Map(
        folders.map((f) => [
          f.id,
          {
            parentFolderId: f.parentFolderId,
            departmentIds: departmentIdsOf(f),
          },
        ]),
      ),
    );
    if (
      visibility.canSeeDocument({
        folderId: document.folderId,
        departmentIds: departmentIdsOf(document),
      })
    ) {
      return true;
    }

    // People asked to sign a document may read it even outside its departments.
    const asSigner = await this.signerModel.count({
      where: { userId },
      include: [
        {
          model: SignatureRequest,
          required: true,
          where: {
            documentId: document.id,
            organizationId: document.organizationId,
          },
        },
      ],
    });
    return asSigner > 0;
  }

  private async signatureImageOwner(
    storageFileId: string,
    userId: string,
  ): Promise<FileOwner | null> {
    const image = await this.imageModel.findOne({
      where: { storageFileId },
      attributes: ['id'],
    });
    if (!image) return null;
    const links = await this.memberImageModel.findAll({
      where: { signatureImageId: image.id },
      attributes: ['organizationMemberId'],
    });
    if (!links.length) return null;
    const owners = await this.memberModel.findAll({
      where: { id: links.map((l) => l.organizationMemberId) },
      attributes: ['id', 'organizationId'],
    });
    if (!owners.length) return null;
    const memberships = await this.memberModel.findAll({
      where: { organizationId: owners.map((o) => o.organizationId), userId },
      attributes: ['organizationId'],
    });
    const sharedOrgs = new Set(memberships.map((m) => m.organizationId));
    const owner = owners.find((o) => sharedOrgs.has(o.organizationId));
    return owner
      ? {
          kind: 'signature_image',
          organizationId: owner.organizationId,
          signatureImageId: image.id,
        }
      : null;
  }
}
