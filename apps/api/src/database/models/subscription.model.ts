import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  AllowNull,
  ForeignKey,
  BelongsTo,
  BelongsToMany,
  HasMany,
  CreatedAt,
  UpdatedAt,
} from 'sequelize-typescript';
import Organization from './organization.model';
import Product from './product.model';
import SubscriptionProduct from './subscription-product.model';
import Payment from './payment.model';
import { SubscriptionStatus } from '../enums/SubscriptionStatus';
import { PaymentProvider } from '../enums/PaymentProvider';

export interface SubscriptionAttributes {
  id: string;
  organizationId: string;
  status: SubscriptionStatus;
  paymentProvider: PaymentProvider | null;
  providerSubscriptionId: string | null;
  stripeCustomerId?: string | null;
  trialStartsAt: Date | null;
  trialEndsAt: Date | null;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  canceledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'subscriptions',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      unique: true,
      fields: ['organization_id'],
      name: 'subscriptions_organization_id_idx',
    },
    {
      fields: ['status'],
      name: 'subscriptions_status_idx',
    },
    {
      fields: ['trial_ends_at'],
      name: 'subscriptions_trial_ends_at_idx',
    },
  ],
})
export class Subscription extends Model<SubscriptionAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @AllowNull(false)
  @ForeignKey(() => Organization)
  @Column(DataType.UUID)
  organizationId!: string;

  @AllowNull(false)
  @Column(DataType.ENUM(...Object.values(SubscriptionStatus)))
  status!: SubscriptionStatus;

  @AllowNull(true)
  @Column(DataType.ENUM(...Object.values(PaymentProvider)))
  paymentProvider!: PaymentProvider | null;

  @AllowNull(true)
  @Column(DataType.STRING(255))
  providerSubscriptionId!: string | null;

  @AllowNull(true)
  @Column(DataType.STRING(255))
  stripeCustomerId!: string | null;

  @AllowNull(true)
  @Column(DataType.DATE)
  trialStartsAt!: Date | null;

  @AllowNull(true)
  @Column(DataType.DATE)
  trialEndsAt!: Date | null;

  @AllowNull(true)
  @Column(DataType.DATE)
  currentPeriodStart!: Date | null;

  @AllowNull(true)
  @Column(DataType.DATE)
  currentPeriodEnd!: Date | null;

  @AllowNull(true)
  @Column(DataType.DATE)
  canceledAt!: Date | null;

  @CreatedAt
  @Column(DataType.DATE)
  createdAt!: Date;

  @UpdatedAt
  @Column(DataType.DATE)
  updatedAt!: Date;

  // Associations
  @BelongsTo(() => Organization)
  organization!: Organization;

  // unique: false - a product can be removed and re-added (the migration only
  // enforces one *active* link, see SubscriptionProduct's indexes)
  @BelongsToMany(() => Product, {
    through: { model: () => SubscriptionProduct, unique: false },
    onDelete: 'CASCADE',
  })
  products!: Product[];

  @HasMany(() => SubscriptionProduct)
  subscriptionProducts!: SubscriptionProduct[];

  @HasMany(() => Payment)
  payments!: Payment[];
}

export default Subscription;
