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
} from 'sequelize-typescript';
import Document from './document.model';
import User from './user.model';
import StorageFile from './storage-file.model';
import DocumentContent from './document-content.model';

export interface DocumentVersionAttributes {
  id: string;
  documentId: string;
  versionNumber: number;
  storageFileId: string;
  uploadedByUserId: string;
  uploadNotes: string | null;
  createdAt: Date;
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
  ],
})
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

  @ForeignKey(() => User)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'uploaded_by_user_id',
  })
  uploadedByUserId!: string;

  @AllowNull(true)
  @Column({
    type: DataType.TEXT,
    field: 'upload_notes',
  })
  uploadNotes!: string | null;

  @CreatedAt
  @Column({ type: DataType.DATE })
  createdAt!: Date;

  // Associations
  @BelongsTo(() => Document)
  document!: Document;

  @BelongsTo(() => User, 'uploadedByUserId')
  uploadedBy!: User;

  @BelongsTo(() => StorageFile)
  storageFile!: StorageFile;

  @HasOne(() => DocumentContent, 'documentVersionId')
  documentContent!: DocumentContent;
}

export default DocumentVersion;
