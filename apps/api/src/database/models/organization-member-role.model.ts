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
import OrganizationMember from './organization-member.model';
import OrganizationRole from './organization-role.model';

export interface OrganizationMemberRoleAttributes {
  id: string;
  organizationMemberId: string;
  organizationRoleId: string;
  assignedAt: Date;
  assignedByMemberId: string;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'organization_member_roles',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      unique: true,
      fields: ['organization_member_id', 'organization_role_id'],
      name: 'organization_member_roles_member_role_unique',
    },
    {
      fields: ['organization_role_id'],
      name: 'organization_member_roles_role_id_idx',
    },
    {
      fields: ['assigned_by_member_id'],
      name: 'organization_member_roles_assigned_by_idx',
    },
  ],
})
export class OrganizationMemberRole extends Model<OrganizationMemberRoleAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @ForeignKey(() => OrganizationMember)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'organization_member_id',
  })
  organizationMemberId!: string;

  @ForeignKey(() => OrganizationRole)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'organization_role_id',
  })
  organizationRoleId!: string;

  @AllowNull(false)
  @Default(DataType.NOW)
  @Column({
    type: DataType.DATE,
    field: 'assigned_at',
  })
  assignedAt!: Date;

  @ForeignKey(() => OrganizationMember)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'assigned_by_member_id',
  })
  assignedByMemberId!: string;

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

  @BelongsTo(() => OrganizationMember, 'organizationMemberId')
  member!: OrganizationMember;

  @BelongsTo(() => OrganizationRole)
  role!: OrganizationRole;

  @BelongsTo(() => OrganizationMember, 'assignedByMemberId')
  assignedBy!: OrganizationMember;
}

export default OrganizationMemberRole;
