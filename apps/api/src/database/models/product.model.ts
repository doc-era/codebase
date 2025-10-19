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
import Subscription from './subscription.model';
import SubscriptionProduct from './subscription-product.model';

export interface ProductAttributes {
  id: string;
  name: string;
  description: string;
  slug: string;
  price: number;
  currency: string;
  isAvailable: boolean;
  stripeProductId?: string | null;
  stripePriceId?: string | null;
  storageMeteredPriceId?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'products',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      unique: true,
      fields: ['slug'],
      name: 'products_slug_idx',
    },
    {
      fields: ['is_available'],
      name: 'products_is_available_idx',
    },
  ],
})
export class Product extends Model<ProductAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @AllowNull(false)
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
    type: DataType.TEXT,
    validate: {
      notEmpty: true,
    },
  })
  description!: string;

  @AllowNull(false)
  @Unique
  @Column({
    type: DataType.STRING(100),
    validate: {
      len: [3, 100],
      notEmpty: true,
      isLowercase: true,
    },
  })
  slug!: string;

  @AllowNull(false)
  @Column({
    type: DataType.DECIMAL(10, 2),
    validate: {
      min: 0,
    },
  })
  price!: number;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(3),
    defaultValue: 'BRL',
    validate: {
      len: [3, 3],
      isUppercase: true,
    },
  })
  currency!: string;

  @AllowNull(false)
  @Column({
    type: DataType.BOOLEAN,
    defaultValue: true,
  })
  isAvailable!: boolean;

  @AllowNull(true)
  @Column(DataType.STRING(255))
  stripeProductId!: string | null;

  @AllowNull(true)
  @Column(DataType.STRING(255))
  stripePriceId!: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.STRING(255),
    field: 'storage_metered_price_id',
  })
  storageMeteredPriceId!: string | null;

  @CreatedAt
  @Column(DataType.DATE)
  createdAt!: Date;

  @UpdatedAt
  @Column(DataType.DATE)
  updatedAt!: Date;

  // Associations
  @BelongsToMany(() => Subscription, () => SubscriptionProduct)
  subscriptions!: Subscription[];
}

export default Product;
