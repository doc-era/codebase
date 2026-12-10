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
import DocumentFolder from './document-folder.model';
import OrganizationDepartment from './organization-department.model';
import DocumentDepartment from './document-department.model';
import DocumentVersion from './document-version.model';
import DocumentDate from './document-date.model';
import OrganizationMember from './organization-member.model';
import CustomerAccount from './customer-account.model';

export interface DocumentAttributes {
  id: string;
  organizationId: string;
  folderId: string | null;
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
  purgedAt: Date | null;
  purgedByUserId: string | null;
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
    {
      fields: ['created_by_customer_account_id'],
      name: 'documents_created_by_customer_account_id_idx',
    },
    {
      fields: ['deleted_at'],
      name: 'documents_deleted_at_idx',
    },
  ],
})
// A purged document (purgedAt set) was removed from the trash but kept because
// it was sent for signature. It always keeps deletedAt, so the default scope
// hides it; withDeleted/onlyDeleted (the trash) leave it out too. Only the
// back office reaches it, through the `purged` scope.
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

  // Exactly one creator: a user or a portal account (documents_creator_one_chk).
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

  /** Purged from the trash but kept (sent for signature); see the scopes. */
  @AllowNull(true)
  @Column({ type: DataType.DATE, field: 'purged_at' })
  purgedAt!: Date | null;

  /** Who purged it; null when the trash cleanup did. */
  @ForeignKey(() => User)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'purged_by_user_id',
    references: { model: 'users', key: 'id' },
    onDelete: 'SET NULL',
  })
  purgedByUserId!: string | null;

  /**
   * Cached array of department IDs that have access to this document.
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
