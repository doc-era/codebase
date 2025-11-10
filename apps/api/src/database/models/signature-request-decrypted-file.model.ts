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
import DocumentVersion from './document-version.model';
import StorageFile from './storage-file.model';

export interface SignatureRequestDecryptedFileAttributes {
  id: string;
  signatureRequestId: string;
  originalVersionId: string;
  storageFileId: string;
  createdAt: Date;
}

@Table({
  tableName: 'signature_request_decrypted_files',
  timestamps: false,
  underscored: true,
  indexes: [
    {
      fields: ['signature_request_id'],
      name: 'signature_request_decrypted_files_request_id_unique',
      unique: true,
    },
    {
      fields: ['storage_file_id'],
      name: 'signature_request_decrypted_files_storage_file_id_idx',
    },
  ],
})
export class SignatureRequestDecryptedFile extends Model<SignatureRequestDecryptedFileAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => SignatureRequest)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'signature_request_id',
    unique: true,
  })
  signatureRequestId!: string;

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

  @CreatedAt
  @Column({
    type: DataType.DATE,
    field: 'created_at',
  })
  createdAt!: Date;

  // Associations
  @BelongsTo(() => SignatureRequest)
  signatureRequest!: SignatureRequest;

  @BelongsTo(() => DocumentVersion)
  originalVersion!: DocumentVersion;

  @BelongsTo(() => StorageFile)
  storageFile!: StorageFile;
}

export default SignatureRequestDecryptedFile;

