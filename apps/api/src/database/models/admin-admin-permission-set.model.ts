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
import { Admin } from './admin.model';
import { AdminPermissionSet } from './admin-permission-set.model';

export interface AdminAdminPermissionSetAttributes {
  id: string;
  adminId: string;
  permissionSetId: string;
  createdAt: Date;
}

@Table({
  tableName: 'admins_permission_sets',
  timestamps: true,
  updatedAt: false,
  underscored: true,
  indexes: [
    {
      unique: true,
      fields: ['admin_id', 'permission_set_id'],
      name: 'admins_permission_sets_unique',
    },
  ],
})
export class AdminAdminPermissionSet extends Model<AdminAdminPermissionSetAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @AllowNull(false)
  @ForeignKey(() => Admin)
  @Column({
    type: DataType.UUID,
    field: 'admin_id',
  })
  adminId!: string;

  @AllowNull(false)
  @ForeignKey(() => AdminPermissionSet)
  @Column({
    type: DataType.UUID,
    field: 'permission_set_id',
  })
  permissionSetId!: string;

  @CreatedAt
  @Column(DataType.DATE)
  createdAt!: Date;
}

export default AdminAdminPermissionSet;
