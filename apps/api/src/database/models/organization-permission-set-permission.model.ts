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
  BelongsTo,
} from 'sequelize-typescript';
import OrganizationPermissionSet from './organization-permission-set.model';
import OrganizationPermission from './organization-permission.model';

export interface OrganizationPermissionSetPermissionAttributes {
  id: string;
  permissionSetId: string;
  permissionId: string;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'organization_permission_set_permissions',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['permission_set_id'],
      name: 'org_perm_set_perms_perm_set_id_idx',
    },
    {
      fields: ['permission_id'],
      name: 'org_perm_set_perms_perm_id_idx',
    },
  ],
})
export class OrganizationPermissionSetPermission extends Model<OrganizationPermissionSetPermissionAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @ForeignKey(() => OrganizationPermissionSet)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'permission_set_id',
  })
  permissionSetId!: string;

  @ForeignKey(() => OrganizationPermission)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'permission_id',
  })
  permissionId!: string;

  @CreatedAt
  @Column(DataType.DATE)
  createdAt!: Date;

  @UpdatedAt
  @Column(DataType.DATE)
  updatedAt!: Date;

  @BelongsTo(() => OrganizationPermissionSet)
  permissionSet!: OrganizationPermissionSet;

  @BelongsTo(() => OrganizationPermission)
  permission!: OrganizationPermission;
}

export default OrganizationPermissionSetPermission;
