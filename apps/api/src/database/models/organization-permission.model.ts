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
import OrganizationPermissionSet from './organization-permission-set.model';
import OrganizationPermissionSetPermission from './organization-permission-set-permission.model';

export interface OrganizationPermissionAttributes {
  id: string;
  name: string;
  description: string;
  resource: string;
  action: string;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'organization_permissions',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      unique: true,
      fields: ['name'],
      name: 'organization_permissions_name_unique',
    },
    {
      fields: ['resource'],
      name: 'organization_permissions_resource_idx',
    },
    {
      fields: ['action'],
      name: 'organization_permissions_action_idx',
    },
  ],
})
export class OrganizationPermission extends Model<OrganizationPermissionAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @AllowNull(false)
  @Unique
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
      len: [3, 255],
    },
  })
  description!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(50),
    validate: {
      len: [2, 50],
    },
  })
  resource!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(50),
    validate: {
      len: [2, 50],
    },
  })
  action!: string;

  @CreatedAt
  @Column(DataType.DATE)
  createdAt!: Date;

  @UpdatedAt
  @Column(DataType.DATE)
  updatedAt!: Date;

  @BelongsToMany(
    () => OrganizationPermissionSet,
    () => OrganizationPermissionSetPermission,
  )
  permissionSets!: OrganizationPermissionSet[];
}

export default OrganizationPermission;
