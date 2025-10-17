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
  DeletedAt,
  Default,
  BelongsToMany,
} from 'sequelize-typescript';
import { Admin } from './admin.model';
import { AdminPermission } from './admin-permission.model';
import { AdminAdminPermissionSet } from './admin-admin-permission-set.model';
import { AdminPermissionSetPermission } from './admin-permission-set-permission.model';

export interface AdminPermissionSetAttributes {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

@Table({
  tableName: 'admin_permission_sets',
  timestamps: true,
  paranoid: true,
  underscored: true,
  indexes: [
    {
      unique: true,
      fields: ['name'],
      name: 'admin_permission_sets_name_unique',
    },
    {
      fields: ['is_active'],
      name: 'admin_permission_sets_is_active_idx',
    },
  ],
})
export class AdminPermissionSet extends Model<AdminPermissionSetAttributes> {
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
  @Default(true)
  @Column({
    type: DataType.BOOLEAN,
    field: 'is_active',
  })
  isActive!: boolean;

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

  // Associations
  @BelongsToMany(() => Admin, () => AdminAdminPermissionSet)
  admins!: Admin[];

  @BelongsToMany(() => AdminPermission, () => AdminPermissionSetPermission)
  permissions!: AdminPermission[];
}

export default AdminPermissionSet;
