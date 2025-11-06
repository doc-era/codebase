import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  AllowNull,
  CreatedAt,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import { SignatureRequest } from './signature-request.model';
import Document from './document.model';
import DocumentVersion from './document-version.model';
import StorageFile from './storage-file.model';

export interface SignedDocumentVersionAttributes {
  id: string;
  signatureRequestId: string;
  documentId: string;
  originalVersionId: string;
  storageFileId: string;
  documentHash: string;
  visualDocumentHash: string;
  hashAlgorithm: string;
  signaturesCount: number;
  metadata: Record<string, any> | null;
  createdAt: Date;
}

@Table({
  tableName: 'signed_document_versions',
  timestamps: false,
  underscored: true,
  indexes: [
    {
      fields: ['signature_request_id'],
      name: 'signed_document_versions_request_id_idx',
      unique: true,
    },
    {
      fields: ['document_id'],
      name: 'signed_document_versions_document_id_idx',
    },
    {
      fields: ['original_version_id'],
      name: 'signed_document_versions_original_version_idx',
    },
    {
      fields: ['storage_file_id'],
      name: 'signed_document_versions_storage_file_idx',
    },
    {
      fields: ['document_hash'],
      name: 'signed_document_versions_hash_idx',
    },
    {
      fields: ['visual_document_hash'],
      name: 'signed_document_versions_visual_hash_idx',
    },
    {
      fields: ['created_at'],
      name: 'signed_document_versions_created_at_idx',
    },
  ],
})
export class SignedDocumentVersion extends Model<SignedDocumentVersionAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => SignatureRequest)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'signature_request_id',
  })
  signatureRequestId!: string;

  @ForeignKey(() => Document)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'document_id',
  })
  documentId!: string;

  @ForeignKey(() => DocumentVersion)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'original_version_id',
  })
  originalVersionId!: string;

  @ForeignKey(() => StorageFile)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'storage_file_id',
  })
  storageFileId!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(64),
    field: 'document_hash',
  })
  documentHash!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(64),
    field: 'visual_document_hash',
  })
  visualDocumentHash!: string;

  @AllowNull(false)
  @Default('SHA-256')
  @Column({
    type: DataType.STRING(20),
    field: 'hash_algorithm',
  })
  hashAlgorithm!: string;

  @AllowNull(false)
  @Column({
    type: DataType.INTEGER,
    field: 'signatures_count',
  })
  signaturesCount!: number;

  @AllowNull(true)
  @Column({
    type: DataType.JSONB,
  })
  metadata!: Record<string, any> | null;

  @CreatedAt
  @Column({
    type: DataType.DATE,
    field: 'created_at',
  })
  createdAt!: Date;

  // Associations
  @BelongsTo(() => SignatureRequest)
  signatureRequest!: SignatureRequest;

  @BelongsTo(() => Document)
  document!: Document;

  @BelongsTo(() => DocumentVersion)
  originalVersion!: DocumentVersion;

  @BelongsTo(() => StorageFile)
  storageFile!: StorageFile;
}

export default SignedDocumentVersion;
