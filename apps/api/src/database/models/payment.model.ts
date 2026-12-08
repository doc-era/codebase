import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  AllowNull,
  ForeignKey,
  BelongsTo,
  CreatedAt,
  UpdatedAt,
} from 'sequelize-typescript';
import Subscription from './subscription.model';
import { PaymentProvider } from '../enums/PaymentProvider';
import { PaymentStatus } from '../enums/PaymentStatus';

export interface PaymentAttributes {
  id: string;
  subscriptionId: string;
  paymentProvider: PaymentProvider;
  providerPaymentId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  paymentMethod: string | null;
  paidAt: Date | null;
  periodStart: Date;
  periodEnd: Date;
  metadata: Record<string, any> | null;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'payments',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['subscription_id'],
      name: 'payments_subscription_id_idx',
    },
    {
      fields: ['status'],
      name: 'payments_status_idx',
    },
    {
      fields: ['payment_provider'],
      name: 'payments_payment_provider_idx',
    },
    {
      // One payment row per provider charge/invoice: makes webhook
      // re-deliveries idempotent
      unique: true,
      fields: ['payment_provider', 'provider_payment_id'],
      name: 'payments_provider_payment_id_unique',
    },
  ],
})
export class Payment extends Model<PaymentAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @AllowNull(false)
  @ForeignKey(() => Subscription)
  @Column(DataType.UUID)
  subscriptionId!: string;

  @AllowNull(false)
  @Column(DataType.ENUM(...Object.values(PaymentProvider)))
  paymentProvider!: PaymentProvider;

  @AllowNull(false)
  @Column(DataType.STRING(255))
  providerPaymentId!: string;

  @AllowNull(false)
  @Column(DataType.DECIMAL(10, 2))
  amount!: number;

  @AllowNull(false)
  @Column(DataType.STRING(3))
  currency!: string;

  @AllowNull(false)
  @Column(DataType.ENUM(...Object.values(PaymentStatus)))
  status!: PaymentStatus;

  @AllowNull(true)
  @Column(DataType.STRING(50))
  paymentMethod!: string | null;

  @AllowNull(true)
  @Column(DataType.DATE)
  paidAt!: Date | null;

  @AllowNull(false)
  @Column(DataType.DATE)
  periodStart!: Date;

  @AllowNull(false)
  @Column(DataType.DATE)
  periodEnd!: Date;

  @AllowNull(true)
  @Column(DataType.JSONB)
  metadata!: Record<string, any> | null;

  @CreatedAt
  @Column(DataType.DATE)
  createdAt!: Date;

  @UpdatedAt
  @Column(DataType.DATE)
  updatedAt!: Date;

  // Associations
  @BelongsTo(() => Subscription)
  subscription!: Subscription;
}

export default Payment;
