import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  AllowNull,
  Unique,
  CreatedAt,
  UpdatedAt,
  BelongsToMany,
} from 'sequelize-typescript';
import { AdminPermissionSet } from './admin-permission-set.model';
import { AdminPermissionSetPermission } from './admin-permission-set-permission.model';

export interface AdminPermissionAttributes {
  id: string;
  name: string;
  description: string;
  resource: string;
  action: string;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'admin_permissions',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      unique: true,
      fields: ['name'],
      name: 'admin_permissions_name_unique',
    },
    {
      fields: ['resource'],
      name: 'admin_permissions_resource_idx',
    },
    {
      fields: ['action'],
      name: 'admin_permissions_action_idx',
    },
  ],
})
export class AdminPermission extends Model<AdminPermissionAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @AllowNull(false)
  @Unique
  @Column({
    type: DataType.STRING(100),
    validate: {
      len: [3, 100],
      notEmpty: true,
    },
  })
  name!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(255),
    validate: {
      len: [3, 255],
      notEmpty: true,
    },
  })
  description!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(50),
    validate: {
      len: [2, 50],
      notEmpty: true,
    },
  })
  resource!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(50),
    validate: {
      len: [2, 50],
      notEmpty: true,
    },
  })
  action!: string;

  @CreatedAt
  @Column(DataType.DATE)
  createdAt!: Date;

  @UpdatedAt
  @Column(DataType.DATE)
  updatedAt!: Date;

  // Associations
  @BelongsToMany(() => AdminPermissionSet, () => AdminPermissionSetPermission)
  permissionSets!: AdminPermissionSet[];
}

export default AdminPermission;
