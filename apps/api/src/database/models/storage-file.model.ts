import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  AllowNull,
  Unique,
  CreatedAt,
  UpdatedAt,
  BelongsTo,
  ForeignKey,
} from 'sequelize-typescript';
import { User } from './user.model';
import Organization from './organization.model';

export interface StorageFileAttributes {
  id: string;
  key: string;
  originalFilename?: string;
  mimeType: string;
  size: number;
  folder: string;
  organizationId?: string;
  uploadedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'storage_files',
  timestamps: true,
  underscored: true,
  paranoid: false,
  indexes: [
    {
      unique: true,
      fields: ['key'],
      name: 'storage_files_key_unique',
    },
    {
      fields: ['uploaded_by'],
      name: 'storage_files_uploaded_by_idx',
    },
    {
      fields: ['created_at'],
      name: 'storage_files_created_at_idx',
    },
    {
      fields: ['folder'],
      name: 'storage_files_folder_idx',
    },
    {
      fields: ['organization_id'],
      name: 'storage_files_organization_id_idx',
    },
  ],
})
export class StorageFile extends Model<StorageFileAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @AllowNull(false)
  @Unique
  @Column({
    type: DataType.STRING(500),
    validate: {
      notEmpty: true,
      len: [1, 500],
    },
  })
  key!: string;

  @AllowNull(true)
  @Column({
    type: DataType.STRING(255),
    field: 'original_filename',
    validate: {
      len: [0, 255],
    },
  })
  originalFilename?: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(100),
    field: 'mime_type',
    validate: {
      notEmpty: true,
      len: [1, 100],
    },
  })
  mimeType!: string;

  @AllowNull(false)
  @Column({
    type: DataType.INTEGER,
    validate: {
      min: 0,
    },
  })
  size!: number;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(200),
    validate: {
      notEmpty: true,
      len: [1, 200],
    },
  })
  folder!: string;

  @ForeignKey(() => Organization)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'organization_id',
  })
  organizationId?: string;

  @ForeignKey(() => User)
  @Column({
    type: DataType.UUID,
    field: 'uploaded_by',
  })
  uploadedBy?: string;

  @CreatedAt
  @Column(DataType.DATE)
  createdAt!: Date;

  @UpdatedAt
  @Column(DataType.DATE)
  updatedAt!: Date;

  @BelongsTo(() => User, 'uploadedBy')
  uploader?: User;

  @BelongsTo(() => Organization, 'organizationId')
  organization?: Organization;
}

export default StorageFile;
