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
  DefaultScope,
  Scopes,
} from 'sequelize-typescript';
import { Op } from 'sequelize';
import Organization from './organization.model';
import User from './user.model';
import OrganizationDepartment from './organization-department.model';
import DocumentFolderDepartment from './document-folder-department.model';
import Document from './document.model';
import OrganizationMember from './organization-member.model';
import CustomerAccount from './customer-account.model';

export interface DocumentFolderAttributes {
  id: string;
  organizationId: string;
  parentFolderId: string | null;
  name: string;
  description: string | null;
  /** Null when a portal account created it (then createdByCustomerAccountId is set). */
  createdByUserId: string | null;
  createdByCustomerAccountId: string | null;
  resolvedDepartmentIds: string[];
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  deletedByMemberId: string | null;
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
      fields: ['created_by_customer_account_id'],
      name: 'document_folders_created_by_customer_account_id_idx',
    },
    {
      fields: ['name'],
      name: 'document_folders_name_idx',
    },
    {
      // Only live folders hold a name (see folder-name-conflict.ts).
      unique: true,
      fields: ['organization_id', 'parent_folder_id', 'name'],
      name: 'document_folders_org_parent_name_live_unique',
      where: { deleted_at: null },
    },
    {
      fields: ['deleted_at'],
      name: 'document_folders_deleted_at_idx',
    },
  ],
})
@DefaultScope(() => ({
  where: { deletedAt: null },
}))
@Scopes(() => ({
  withDeleted: {},
  onlyDeleted: {
    where: { deletedAt: { [Op.ne]: null } },
  },
}))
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

  // Exactly one creator: a user or a portal account (document_folders_creator_one_chk).
  @ForeignKey(() => User)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'created_by_user_id',
  })
  createdByUserId!: string | null;

  @ForeignKey(() => CustomerAccount)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'created_by_customer_account_id',
  })
  createdByCustomerAccountId!: string | null;

  @CreatedAt
  @Column({ type: DataType.DATE })
  createdAt!: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE })
  updatedAt!: Date;

  @AllowNull(true)
  @Column({ type: DataType.DATE, field: 'deleted_at' })
  deletedAt!: Date | null;

  @ForeignKey(() => OrganizationMember)
  @AllowNull(true)
  @Column({ type: DataType.UUID, field: 'deleted_by_member_id' })
  deletedByMemberId!: string | null;

  /**
   * Cached array of department IDs that have access to this folder.
   * - Empty array [] means visible to all organization members
   * - Calculated automatically via RabbitMQ events
   * - Should not be modified manually
   * - May have a delay of a few seconds until calculated
   */
  @AllowNull(false)
  @Default([])
  @Column({ type: DataType.JSONB, field: 'resolved_department_ids' })
  resolvedDepartmentIds!: string[];

  // Associations
  @BelongsTo(() => Organization)
  organization!: Organization;

  @BelongsTo(() => User, 'createdByUserId')
  createdBy!: User | null;

  @BelongsTo(() => CustomerAccount, {
    foreignKey: 'createdByCustomerAccountId',
    // RESTRICT: the creator CHECK forbids nulling the only creator.
    onDelete: 'RESTRICT',
  })
  createdByCustomerAccount!: CustomerAccount | null;

  @BelongsTo(() => OrganizationMember, 'deletedByMemberId')
  deletedBy!: OrganizationMember;

  // Purging a folder removes its whole subtree (migration: ON DELETE CASCADE).
  @BelongsTo(() => DocumentFolder, {
    foreignKey: 'parentFolderId',
    onDelete: 'CASCADE',
  })
  parentFolder!: DocumentFolder;

  @HasMany(() => DocumentFolder, {
    foreignKey: 'parentFolderId',
    onDelete: 'CASCADE',
  })
  subFolders!: DocumentFolder[];

  @HasMany(() => Document, 'folderId')
  documents!: Document[];

  @BelongsToMany(() => OrganizationDepartment, () => DocumentFolderDepartment)
  departments!: OrganizationDepartment[];
}

export default DocumentFolder;
