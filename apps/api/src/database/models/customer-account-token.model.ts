import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  AllowNull,
  CreatedAt,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import CustomerAccount from './customer-account.model';

export type CustomerAccountTokenType = 'invite' | 'reset';

export interface CustomerAccountTokenAttributes {
  id: string;
  customerAccountId: string;
  type: CustomerAccountTokenType;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

/** Single-use invite/reset tokens; only the SHA-256 hash is stored. */
@Table({
  tableName: 'customer_account_tokens',
  timestamps: true,
  updatedAt: false,
  underscored: true,
  indexes: [
    {
      fields: ['customer_account_id'],
      name: 'customer_account_tokens_account_id_idx',
    },
  ],
})
export class CustomerAccountToken extends Model<CustomerAccountTokenAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => CustomerAccount)
  @AllowNull(false)
  @Column({ type: DataType.UUID, field: 'customer_account_id' })
  customerAccountId!: string;

  @AllowNull(false)
  @Column({ type: DataType.ENUM('invite', 'reset') })
  type!: CustomerAccountTokenType;

  @AllowNull(false)
  @Column({ type: DataType.STRING(64), field: 'token_hash', unique: true })
  tokenHash!: string;

  @AllowNull(false)
  @Column({ type: DataType.DATE, field: 'expires_at' })
  expiresAt!: Date;

  @AllowNull(true)
  @Column({ type: DataType.DATE, field: 'used_at' })
  usedAt!: Date | null;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  createdAt!: Date;

  @BelongsTo(() => CustomerAccount, { onDelete: 'CASCADE' })
  customerAccount!: CustomerAccount;
}

export default CustomerAccountToken;
