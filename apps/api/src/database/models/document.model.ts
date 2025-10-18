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
import DocumentFolder from './document-folder.model';
import OrganizationDepartment from './organization-department.model';
import DocumentDepartment from './document-department.model';
import DocumentVersion from './document-version.model';
import DocumentDate from './document-date.model';

export interface DocumentAttributes {
  id: string;
  organizationId: string;
  folderId: string | null;
  name: string;
  description: string | null;
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'documents',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['organization_id'],
      name: 'documents_organization_id_idx',
    },
    {
      fields: ['folder_id'],
      name: 'documents_folder_id_idx',
    },
    {
      fields: ['created_by_user_id'],
      name: 'documents_created_by_user_id_idx',
    },
  ],
})
export class Document extends Model<DocumentAttributes> {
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
    field: 'folder_id',
  })
  folderId!: string | null;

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

  @BelongsTo(() => DocumentFolder, 'folderId')
  folder!: DocumentFolder;

  @HasMany(() => DocumentVersion)
  versions!: DocumentVersion[];

  @HasMany(() => DocumentDate)
  dates!: DocumentDate[];

  @BelongsToMany(() => OrganizationDepartment, () => DocumentDepartment)
  departments!: OrganizationDepartment[];
}

export default Document;
