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
  DeletedAt,
  ForeignKey,
  BelongsTo,
  BelongsToMany,
} from 'sequelize-typescript';
import Organization from './organization.model';
import OrganizationPermission from './organization-permission.model';
import OrganizationPermissionSetPermission from './organization-permission-set-permission.model';
import OrganizationMember from './organization-member.model';
import OrganizationMemberPermissionSet from './organization-member-permission-set.model';

export interface OrganizationPermissionSetAttributes {
  id: string;
  organizationId: string;
  name: string;
  description: string;
  isActive: boolean;
  systemKey?: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

@Table({
  tableName: 'organization_permission_sets',
  timestamps: true,
  paranoid: true,
  underscored: true,
  indexes: [
    {
      unique: true,
      fields: ['organization_id', 'name'],
      name: 'organization_permission_sets_org_name_unique',
    },
    {
      fields: ['organization_id'],
      name: 'organization_permission_sets_organization_id_idx',
    },
    {
      fields: ['is_active'],
      name: 'organization_permission_sets_is_active_idx',
    },
  ],
})
export class OrganizationPermissionSet extends Model<OrganizationPermissionSetAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @ForeignKey(() => Organization)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'organization_id',
  })
  organizationId!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(100),
    validate: {
      len: [3, 100],
    },
  })
  name!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(255),
    validate: {
      len: [0, 255],
    },
  })
  description!: string;

  @AllowNull(false)
  @Default(true)
  @Column({
    type: DataType.BOOLEAN,
    field: 'is_active',
  })
  isActive!: boolean;

  /** Default set this row was created as (owner, admin, ...); null = custom. */
  @AllowNull(true)
  @Column({ type: DataType.STRING(30), field: 'system_key' })
  systemKey?: string | null;

  @CreatedAt
  @Column(DataType.DATE)
  createdAt!: Date;

  @UpdatedAt
  @Column(DataType.DATE)
  updatedAt!: Date;

  @DeletedAt
  @Column({
    type: DataType.DATE,
    field: 'deleted_at',
  })
  deletedAt?: Date | null;

  @BelongsTo(() => Organization)
  organization!: Organization;

  @BelongsToMany(
    () => OrganizationPermission,
    () => OrganizationPermissionSetPermission,
  )
  permissions!: OrganizationPermission[];

  @BelongsToMany(
    () => OrganizationMember,
    () => OrganizationMemberPermissionSet,
  )
  members!: OrganizationMember[];
}

export default OrganizationPermissionSet;
