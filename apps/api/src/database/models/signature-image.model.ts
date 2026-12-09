import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  AllowNull,
  Default,
  CreatedAt,
  UpdatedAt,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import StorageFile from './storage-file.model';

export enum SignatureImageType {
  TEXT = 'text',
  UPLOAD = 'upload',
  DRAW = 'draw',
}

export interface SignatureImageAttributes {
  id: string;
  storageFileId: string;
  type: SignatureImageType;
  metadata: Record<string, any>;
  signerId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'signature_images',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['storage_file_id'],
      name: 'signature_images_storage_file_id_idx',
    },
    {
      fields: ['type'],
      name: 'signature_images_type_idx',
    },
    {
      fields: ['created_at'],
      name: 'signature_images_created_at_idx',
    },
  ],
})
export class SignatureImage extends Model<SignatureImageAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @ForeignKey(() => StorageFile)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'storage_file_id',
  })
  storageFileId!: string;

  @AllowNull(false)
  @Column({
    type: DataType.ENUM(...Object.values(SignatureImageType)),
    validate: {
      isIn: [Object.values(SignatureImageType)],
    },
  })
  type!: SignatureImageType;

  @AllowNull(false)
  @Default({})
  @Column(DataType.JSONB)
  metadata!: Record<string, any>;

  // External signer that created this image (null for member images). No
  // @ForeignKey/@BelongsTo on purpose (signers already reference
  // signature_images); the FK is declared on the column so the schema drift
  // check compares it with the migration.
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'signer_id',
    references: { model: 'signature_request_signers', key: 'id' },
    onDelete: 'SET NULL',
  })
  signerId!: string | null;

  @CreatedAt
  @Column(DataType.DATE)
  createdAt!: Date;

  @UpdatedAt
  @Column(DataType.DATE)
  updatedAt!: Date;

  @BelongsTo(() => StorageFile)
  storageFile!: StorageFile;
}

export default SignatureImage;
