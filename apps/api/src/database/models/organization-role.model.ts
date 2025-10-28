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
  BelongsToMany,
} from 'sequelize-typescript';
import Organization from './organization.model';
import OrganizationMember from './organization-member.model';
import OrganizationMemberRole from './organization-member-role.model';

export interface OrganizationRoleAttributes {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  isSystemRole: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'organization_roles',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      unique: true,
      fields: ['organization_id', 'name'],
      name: 'organization_roles_org_name_unique',
    },
    {
      fields: ['organization_id'],
      name: 'organization_roles_organization_id_idx',
    },
    {
      fields: ['is_system_role'],
      name: 'organization_roles_is_system_role_idx',
    },
    {
      fields: ['is_active'],
      name: 'organization_roles_is_active_idx',
    },
  ],
})
export class OrganizationRole extends Model<OrganizationRoleAttributes> {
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
  @Column(DataType.STRING)
  name!: string;

  @AllowNull(true)
  @Column(DataType.TEXT)
  description!: string | null;

  @AllowNull(false)
  @Default(false)
  @Column({
    type: DataType.BOOLEAN,
    field: 'is_system_role',
  })
  isSystemRole!: boolean;

  @AllowNull(false)
  @Default(true)
  @Column({
    type: DataType.BOOLEAN,
    field: 'is_active',
  })
  isActive!: boolean;

  @CreatedAt
  @Column({
    type: DataType.DATE,
    field: 'created_at',
  })
  createdAt!: Date;

  @UpdatedAt
  @Column({
    type: DataType.DATE,
    field: 'updated_at',
  })
  updatedAt!: Date;

  @BelongsTo(() => Organization)
  organization!: Organization;

  @BelongsToMany(() => OrganizationMember, () => OrganizationMemberRole)
  members!: OrganizationMember[];
}

export default OrganizationRole;
