import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  AllowNull,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import Subscription from './subscription.model';
import Product from './product.model';

export interface SubscriptionProductAttributes {
  id: string;
  subscriptionId: string;
  productId: string;
  quantity: number;
  addedAt: Date;
  removedAt: Date | null;
}

@Table({
  tableName: 'subscription_products',
  timestamps: false,
  underscored: true,
  indexes: [
    {
      fields: ['subscription_id'],
      name: 'subscription_products_subscription_id_idx',
    },
    {
      fields: ['product_id'],
      name: 'subscription_products_product_id_idx',
    },
    // Mirrors the migration: one active link per product, removed links kept
    {
      unique: true,
      fields: ['subscription_id', 'product_id'],
      where: { removed_at: null },
      name: 'subscription_products_unique_active',
    },
  ],
})
export class SubscriptionProduct extends Model<SubscriptionProductAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @AllowNull(false)
  @ForeignKey(() => Subscription)
  @Column(DataType.UUID)
  subscriptionId!: string;

  @AllowNull(false)
  @ForeignKey(() => Product)
  @Column(DataType.UUID)
  productId!: string;

  @AllowNull(false)
  @Column({ type: DataType.INTEGER, defaultValue: 1 })
  quantity!: number;

  @AllowNull(false)
  @Column({ type: DataType.DATE, defaultValue: DataType.NOW })
  addedAt!: Date;

  @AllowNull(true)
  @Column(DataType.DATE)
  removedAt!: Date | null;

  // Associations
  @BelongsTo(() => Subscription)
  subscription!: Subscription;

  @BelongsTo(() => Product, { onDelete: 'RESTRICT' })
  product!: Product;
}

export default SubscriptionProduct;
