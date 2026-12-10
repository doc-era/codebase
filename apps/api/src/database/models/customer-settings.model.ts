import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  AllowNull,
  CreatedAt,
  UpdatedAt,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import Organization from './organization.model';
import DocumentFolder from './document-folder.model';

export interface CustomerSettingsAttributes {
  organizationId: string;
  clientFoldersEnabled?: boolean;
  clientFoldersParentFolderId?: string | null;
  portalEnabled?: boolean;
  clientFolderTemplate?: string[];
  createdAt?: Date;
  updatedAt?: Date;
}

@Table({
  tableName: 'customer_settings',
  timestamps: true,
  underscored: true,
})
export class CustomerSettings extends Model<CustomerSettingsAttributes> {
  @PrimaryKey
  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, field: 'organization_id' })
  organizationId!: string;

  @AllowNull(false)
  @Default(false)
  @Column({ type: DataType.BOOLEAN, field: 'client_folders_enabled' })
  clientFoldersEnabled!: boolean;

  @ForeignKey(() => DocumentFolder)
  @AllowNull(true)
  @Column({ type: DataType.UUID, field: 'client_folders_parent_folder_id' })
  clientFoldersParentFolderId!: string | null;

  @AllowNull(false)
  @Default(false)
  @Column({ type: DataType.BOOLEAN, field: 'portal_enabled' })
  portalEnabled!: boolean;

  @AllowNull(false)
  @Column({
    type: DataType.JSONB,
    field: 'client_folder_template',
    defaultValue: [],
  })
  clientFolderTemplate!: string[];

  @CreatedAt
  @Column({ type: DataType.DATE })
  createdAt!: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE })
  updatedAt!: Date;

  // Same ON DELETE rules as the migration
  @BelongsTo(() => Organization, { onDelete: 'CASCADE' })
  organization!: Organization;

  @BelongsTo(() => DocumentFolder, {
    foreignKey: 'clientFoldersParentFolderId',
    onDelete: 'SET NULL',
  })
  parentFolder!: DocumentFolder | null;
}

export default CustomerSettings;
