import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  AllowNull,
  ForeignKey,
  CreatedAt,
} from 'sequelize-typescript';
import { AdminPermissionSet } from './admin-permission-set.model';
import { AdminPermission } from './admin-permission.model';

export interface AdminPermissionSetPermissionAttributes {
  id: string;
  permissionSetId: string;
  permissionId: string;
  createdAt: Date;
}

@Table({
  tableName: 'admin_permission_sets_permissions',
  timestamps: true,
  updatedAt: false,
  underscored: true,
  indexes: [
    {
      unique: true,
      fields: ['permission_set_id', 'permission_id'],
      name: 'admin_permission_sets_permissions_unique',
    },
  ],
})
export class AdminPermissionSetPermission extends Model<AdminPermissionSetPermissionAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @AllowNull(false)
  @ForeignKey(() => AdminPermissionSet)
  @Column({
    type: DataType.UUID,
    field: 'permission_set_id',
  })
  permissionSetId!: string;

  @AllowNull(false)
  @ForeignKey(() => AdminPermission)
  @Column({
    type: DataType.UUID,
    field: 'permission_id',
  })
  permissionId!: string;

  @CreatedAt
  @Column(DataType.DATE)
  createdAt!: Date;
}

export default AdminPermissionSetPermission;
