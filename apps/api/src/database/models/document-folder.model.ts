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
  HasMany,
  BelongsToMany,
} from 'sequelize-typescript';
import Organization from './organization.model';
import User from './user.model';
import OrganizationDepartment from './organization-department.model';
import DocumentFolderDepartment from './document-folder-department.model';
import Document from './document.model';

export interface DocumentFolderAttributes {
  id: string;
  organizationId: string;
  parentFolderId: string | null;
  name: string;
  description: string | null;
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'document_folders',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['organization_id'],
      name: 'document_folders_organization_id_idx',
    },
    {
      fields: ['parent_folder_id'],
      name: 'document_folders_parent_folder_id_idx',
    },
    {
      fields: ['name'],
      name: 'document_folders_name_idx',
    },
    {
      unique: true,
      fields: ['organization_id', 'parent_folder_id', 'name'],
      name: 'document_folders_org_parent_name_unique',
    },
  ],
})
export class DocumentFolder extends Model<DocumentFolderAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => Organization)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'organization_id',
  })
  organizationId!: string;

  @ForeignKey(() => DocumentFolder)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'parent_folder_id',
  })
  parentFolderId!: string | null;

  @AllowNull(false)
  @Column({ type: DataType.STRING(255) })
  name!: string;

  @AllowNull(true)
  @Column({ type: DataType.TEXT })
  description!: string | null;

  @ForeignKey(() => User)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'created_by_user_id',
  })
  createdByUserId!: string;

  @CreatedAt
  @Column({ type: DataType.DATE })
  createdAt!: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE })
  updatedAt!: Date;

  // Associations
  @BelongsTo(() => Organization)
  organization!: Organization;

  @BelongsTo(() => User, 'createdByUserId')
  createdBy!: User;

  @BelongsTo(() => DocumentFolder, 'parentFolderId')
  parentFolder!: DocumentFolder;

  @HasMany(() => DocumentFolder, 'parentFolderId')
  subFolders!: DocumentFolder[];

  @HasMany(() => Document, 'folderId')
  documents!: Document[];

  @BelongsToMany(() => OrganizationDepartment, () => DocumentFolderDepartment)
  departments!: OrganizationDepartment[];
}

export default DocumentFolder;
