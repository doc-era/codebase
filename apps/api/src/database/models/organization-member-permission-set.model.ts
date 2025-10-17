import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  AllowNull,
  CreatedAt,
  UpdatedAt,
  ForeignKey,
} from 'sequelize-typescript';
import OrganizationMember from './organization-member.model';
import OrganizationPermissionSet from './organization-permission-set.model';

export interface OrganizationMemberPermissionSetAttributes {
  id: string;
  memberId: string;
  permissionSetId: string;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'organization_member_permission_sets',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['member_id'],
      name: 'org_member_perm_sets_member_id_idx',
    },
    {
      fields: ['permission_set_id'],
      name: 'org_member_perm_sets_perm_set_id_idx',
    },
  ],
})
export class OrganizationMemberPermissionSet extends Model<OrganizationMemberPermissionSetAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @ForeignKey(() => OrganizationMember)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'member_id',
  })
  memberId!: string;

  @ForeignKey(() => OrganizationPermissionSet)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'permission_set_id',
  })
  permissionSetId!: string;

  @CreatedAt
  @Column(DataType.DATE)
  createdAt!: Date;

  @UpdatedAt
  @Column(DataType.DATE)
  updatedAt!: Date;
}

export default OrganizationMemberPermissionSet;
