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
  HasOne,
  HasMany,
  DefaultScope,
  Scopes,
} from 'sequelize-typescript';
import { Op } from 'sequelize';
import Document from './document.model';
import User from './user.model';
import StorageFile from './storage-file.model';
import DocumentContent from './document-content.model';
import DocumentVersionExistingSignature from './document-version-existing-signature.model';
import CustomerAccount from './customer-account.model';

export interface DocumentVersionAttributes {
  id: string;
  documentId: string;
  versionNumber: number;
  storageFileId: string;
  /** Null when a portal account uploaded it (then uploadedByCustomerAccountId is set). */
  uploadedByUserId: string | null;
  uploadedByCustomerAccountId: string | null;
  uploadNotes: string | null;
  isPasswordProtected: boolean | null;
  createdAt: Date;
  deletedAt: Date | null;
  deletedByUserId: string | null;
  purgedAt: Date | null;
  purgedByUserId: string | null;
}

@Table({
  tableName: 'document_versions',
  timestamps: false,
  underscored: true,
  indexes: [
    {
      unique: true,
      fields: ['document_id', 'version_number'],
      name: 'document_versions_document_version_unique',
    },
    {
      fields: ['document_id'],
      name: 'document_versions_document_id_idx',
    },
    {
      fields: ['storage_file_id'],
      name: 'document_versions_storage_file_id_idx',
    },
    {
      fields: ['uploaded_by_customer_account_id'],
      name: 'document_versions_uploaded_by_customer_account_id_idx',
    },
    {
      fields: ['deleted_at'],
      name: 'document_versions_deleted_at_idx',
    },
  ],
})
// Purged versions (purgedAt set, deletedAt kept) are hidden like in Document.
@DefaultScope(() => ({
  where: { deletedAt: null },
}))
@Scopes(() => ({
  withDeleted: {
    where: { purgedAt: null },
  },
  onlyDeleted: {
    where: { deletedAt: { [Op.ne]: null }, purgedAt: null },
  },
  purged: {
    where: { purgedAt: { [Op.ne]: null } },
  },
}))
export class DocumentVersion extends Model<DocumentVersionAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => Document)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'document_id',
  })
  documentId!: string;

  @AllowNull(false)
  @Column({
    type: DataType.INTEGER,
    field: 'version_number',
  })
  versionNumber!: number;

  @ForeignKey(() => StorageFile)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'storage_file_id',
  })
  storageFileId!: string;

  // Exactly one uploader: a user or a portal account (document_versions_uploader_one_chk).
  @ForeignKey(() => User)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'uploaded_by_user_id',
  })
  uploadedByUserId!: string | null;

  @ForeignKey(() => CustomerAccount)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'uploaded_by_customer_account_id',
  })
  uploadedByCustomerAccountId!: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.TEXT,
    field: 'upload_notes',
  })
  uploadNotes!: string | null;

  @AllowNull(true)
  @Default(false)
  @Column({
    type: DataType.BOOLEAN,
    field: 'is_password_protected',
  })
  isPasswordProtected!: boolean | null;

  @CreatedAt
  @Column({ type: DataType.DATE })
  createdAt!: Date;

  @AllowNull(true)
  @Column({ type: DataType.DATE, field: 'deleted_at' })
  deletedAt!: Date | null;

  @ForeignKey(() => User)
  @AllowNull(true)
  @Column({ type: DataType.UUID, field: 'deleted_by_user_id' })
  deletedByUserId!: string | null;

  /** Purged from the trash but kept (sent for signature). */
  @AllowNull(true)
  @Column({ type: DataType.DATE, field: 'purged_at' })
  purgedAt!: Date | null;

  @ForeignKey(() => User)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'purged_by_user_id',
    references: { model: 'users', key: 'id' },
    onDelete: 'SET NULL',
  })
  purgedByUserId!: string | null;

  // Associations
  @BelongsTo(() => Document)
  document!: Document;

  @BelongsTo(() => User, 'uploadedByUserId')
  uploadedBy!: User | null;

  @BelongsTo(() => CustomerAccount, {
    foreignKey: 'uploadedByCustomerAccountId',
    // RESTRICT: the creator CHECK forbids nulling the only creator.
    onDelete: 'RESTRICT',
  })
  uploadedByCustomerAccount!: CustomerAccount | null;

  @BelongsTo(() => User, 'deletedByUserId')
  deletedBy!: User;

  @BelongsTo(() => StorageFile)
  storageFile!: StorageFile;

  @HasOne(() => DocumentContent, 'documentVersionId')
  documentContent!: DocumentContent;

  @HasMany(() => DocumentVersionExistingSignature, 'documentVersionId')
  existingSignatures!: DocumentVersionExistingSignature[];
}

export default DocumentVersion;
