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
import User from './user.model';
import OrganizationPermissionSet from './organization-permission-set.model';
import OrganizationMemberPermissionSet from './organization-member-permission-set.model';
import OrganizationDepartment from './organization-department.model';
import OrganizationMemberDepartment from './organization-member-department.model';
import OrganizationRole from './organization-role.model';
import OrganizationMemberRole from './organization-member-role.model';
import BiometricVerification from './biometric-verification.model';

export interface OrganizationMemberAttributes {
  id: string;
  organizationId: string;
  userId: string;
  biometricVerificationId: string | null;
  isActive: boolean;
  joinedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'organization_members',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      unique: true,
      fields: ['organization_id', 'user_id'],
      name: 'organization_members_org_user_unique',
    },
    {
      fields: ['organization_id'],
      name: 'organization_members_organization_id_idx',
    },
    {
      fields: ['user_id'],
      name: 'organization_members_user_id_idx',
    },
    {
      fields: ['joined_at'],
      name: 'organization_members_joined_at_idx',
    },
  ],
})
export class OrganizationMember extends Model<OrganizationMemberAttributes> {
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

  @ForeignKey(() => User)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'user_id',
  })
  userId!: string;

  @ForeignKey(() => BiometricVerification)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'biometric_verification_id',
  })
  biometricVerificationId!: string | null;

  @AllowNull(false)
  @Default(true)
  @Column({
    type: DataType.BOOLEAN,
    field: 'is_active',
  })
  isActive!: boolean;

  @AllowNull(false)
  @Default(DataType.NOW)
  @Column({
    type: DataType.DATE,
    field: 'joined_at',
  })
  joinedAt!: Date;

  @CreatedAt
  @Column(DataType.DATE)
  createdAt!: Date;

  @UpdatedAt
  @Column(DataType.DATE)
  updatedAt!: Date;

  @BelongsTo(() => Organization)
  organization!: Organization;

  @BelongsTo(() => User)
  user!: User;

  @BelongsTo(() => BiometricVerification)
  biometricVerification!: BiometricVerification;

  @BelongsToMany(
    () => OrganizationPermissionSet,
    () => OrganizationMemberPermissionSet,
  )
  permissionSets!: OrganizationPermissionSet[];

  @BelongsToMany(
    () => OrganizationDepartment,
    () => OrganizationMemberDepartment,
  )
  departments!: OrganizationDepartment[];

  @BelongsToMany(() => OrganizationRole, () => OrganizationMemberRole)
  roles!: OrganizationRole[];
}

export default OrganizationMember;
