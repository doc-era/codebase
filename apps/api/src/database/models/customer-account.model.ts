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
  HasMany,
} from 'sequelize-typescript';
import Organization from './organization.model';
import Customer from './customer.model';
import OrganizationMember from './organization-member.model';
import CustomerAccountToken from './customer-account-token.model';

export type CustomerAccountStatus = 'invited' | 'active' | 'disabled';

export interface CustomerAccountAttributes {
  id: string;
  organizationId: string;
  customerId: string;
  email: string;
  passwordHash: string | null;
  status: CustomerAccountStatus;
  representativeName: string | null;
  representativeCpf: string | null;
  invitedByMemberId: string | null;
  invitedAt: Date | null;
  activatedAt: Date | null;
  lastLoginAt: Date | null;
  lastPasswordChangedAt: Date | null;
  failedLoginCount: number;
  lockedUntil: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Portal login of a customer (one per customer). */
@Table({
  tableName: 'customer_accounts',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['organization_id'],
      name: 'customer_accounts_organization_id_idx',
    },
  ],
})
export class CustomerAccount extends Model<CustomerAccountAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => Organization)
  @AllowNull(false)
  @Column({ type: DataType.UUID, field: 'organization_id' })
  organizationId!: string;

  @ForeignKey(() => Customer)
  @AllowNull(false)
  @Column({ type: DataType.UUID, field: 'customer_id', unique: true })
  customerId!: string;

  @AllowNull(false)
  @Column({ type: DataType.STRING(255) })
  email!: string;

  @AllowNull(true)
  @Column({ type: DataType.STRING(255), field: 'password_hash' })
  passwordHash!: string | null;

  @AllowNull(false)
  @Default('invited')
  @Column({ type: DataType.ENUM('invited', 'active', 'disabled') })
  status!: CustomerAccountStatus;

  @AllowNull(true)
  @Column({ type: DataType.STRING(200), field: 'representative_name' })
  representativeName!: string | null;

  @AllowNull(true)
  @Column({ type: DataType.STRING(11), field: 'representative_cpf' })
  representativeCpf!: string | null;

  @ForeignKey(() => OrganizationMember)
  @AllowNull(true)
  @Column({ type: DataType.UUID, field: 'invited_by_member_id' })
  invitedByMemberId!: string | null;

  @AllowNull(true)
  @Column({ type: DataType.DATE, field: 'invited_at' })
  invitedAt!: Date | null;

  @AllowNull(true)
  @Column({ type: DataType.DATE, field: 'activated_at' })
  activatedAt!: Date | null;

  @AllowNull(true)
  @Column({ type: DataType.DATE, field: 'last_login_at' })
  lastLoginAt!: Date | null;

  @AllowNull(true)
  @Column({ type: DataType.DATE, field: 'last_password_changed_at' })
  lastPasswordChangedAt!: Date | null;

  @AllowNull(false)
  @Default(0)
  @Column({ type: DataType.INTEGER, field: 'failed_login_count' })
  failedLoginCount!: number;

  @AllowNull(true)
  @Column({ type: DataType.DATE, field: 'locked_until' })
  lockedUntil!: Date | null;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  createdAt!: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, field: 'updated_at' })
  updatedAt!: Date;

  @BelongsTo(() => Organization, { onDelete: 'CASCADE' })
  organization!: Organization;

  @BelongsTo(() => Customer, { onDelete: 'CASCADE' })
  customer!: Customer;

  @BelongsTo(() => OrganizationMember, {
    foreignKey: 'invitedByMemberId',
    onDelete: 'SET NULL',
  })
  invitedByMember!: OrganizationMember | null;

  @HasMany(() => CustomerAccountToken)
  tokens!: CustomerAccountToken[];
}

export default CustomerAccount;
