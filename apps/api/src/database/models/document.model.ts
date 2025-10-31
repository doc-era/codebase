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

export interface DocumentAttributes {
  id: string;
  organizationId: string;
  folderId: string | null;
  name: string;
  description: string | null;
  createdByUserId: string;
  resolvedDepartmentIds: string[];
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  deletedByMemberId: string | null;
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
      fields: ['deleted_at'],
      name: 'documents_deleted_at_idx',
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

  @AllowNull(true)
  @Column({ type: DataType.DATE, field: 'deleted_at' })
  deletedAt!: Date | null;

  @ForeignKey(() => OrganizationMember)
  @AllowNull(true)
  @Column({ type: DataType.UUID, field: 'deleted_by_member_id' })
  deletedByMemberId!: string | null;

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
  createdBy!: User;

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
