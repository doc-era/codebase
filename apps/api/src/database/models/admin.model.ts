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
import { AdminPermissionSet } from './admin-permission-set.model';
import { AdminAdminPermissionSet } from './admin-admin-permission-set.model';

export interface AdminAttributes {
  id: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  lastLoginAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

@Table({
  tableName: 'admins',
  timestamps: true,
  paranoid: true,
  underscored: true,
  indexes: [
    {
      unique: true,
      fields: ['email'],
      name: 'admins_email_unique',
    },
    {
      fields: ['is_active'],
      name: 'admins_is_active_idx',
    },
    {
      fields: ['created_at'],
      name: 'admins_created_at_idx',
    },
  ],
})
export class Admin extends Model<AdminAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @AllowNull(false)
  @Unique
  @Column({
    type: DataType.STRING(255),
    validate: {
      isEmail: true,
      len: [5, 255],
    },
  })
  email!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(255),
    validate: {
      len: [8, 255],
    },
  })
  password!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(100),
    field: 'first_name',
    validate: {
      len: [2, 100],
      notEmpty: true,
    },
  })
  firstName!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(100),
    field: 'last_name',
    validate: {
      len: [2, 100],
      notEmpty: true,
    },
  })
  lastName!: string;

  @AllowNull(false)
  @Default(true)
  @Column({
    type: DataType.BOOLEAN,
    field: 'is_active',
  })
  isActive!: boolean;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'last_login_at',
  })
  lastLoginAt?: Date | null;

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
  @BelongsToMany(() => AdminPermissionSet, () => AdminAdminPermissionSet)
  permissionSets!: AdminPermissionSet[];
}

export default Admin;
