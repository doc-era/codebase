import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  AllowNull,
  CreatedAt,
  UpdatedAt,
  BelongsTo,
  ForeignKey,
  BelongsToMany,
  HasMany,
  Default,
} from 'sequelize-typescript';
import { User } from './user.model';
import { StorageFile } from './storage-file.model';
import { ProductFile } from './product-file.model';

export interface ProductAttributes {
  id: string;
  userId: string;
  shopeeItemId: string;
  shopeeShopId: string;
  productName: string;
  priceMin: number;
  priceMax: number;
  productLink?: string;
  shopeeMetadata: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'products',
  timestamps: true,
  underscored: true,
  paranoid: false,
  indexes: [
    {
      fields: ['user_id'],
      name: 'products_user_id_idx',
    },
    {
      fields: ['shopee_item_id'],
      name: 'products_shopee_item_id_idx',
    },
    {
      fields: ['created_at'],
      name: 'products_created_at_idx',
    },
    {
      unique: true,
      fields: ['user_id', 'shopee_item_id'],
      name: 'products_user_shopee_item_unique',
    },
  ],
})
export class Product extends Model<ProductAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @ForeignKey(() => User)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'user_id',
  })
  userId!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(100),
    field: 'shopee_item_id',
    validate: {
      notEmpty: true,
      len: [1, 100],
    },
  })
  shopeeItemId!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(100),
    field: 'shopee_shop_id',
    validate: {
      notEmpty: true,
      len: [1, 100],
    },
  })
  shopeeShopId!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(500),
    field: 'product_name',
    validate: {
      notEmpty: true,
      len: [1, 500],
    },
  })
  productName!: string;

  @AllowNull(false)
  @Column({
    type: DataType.DECIMAL(10, 2),
    field: 'price_min',
    validate: {
      min: 0,
    },
  })
  priceMin!: number;

  @AllowNull(false)
  @Column({
    type: DataType.DECIMAL(10, 2),
    field: 'price_max',
    validate: {
      min: 0,
    },
  })
  priceMax!: number;

  @AllowNull(true)
  @Column({
    type: DataType.STRING(1000),
    field: 'product_link',
    validate: {
      len: [0, 1000],
      isUrl: true,
    },
  })
  productLink?: string;

  @AllowNull(false)
  @Default({})
  @Column({
    type: DataType.JSONB,
    field: 'shopee_metadata',
  })
  shopeeMetadata!: Record<string, any>;

  @CreatedAt
  @Column(DataType.DATE)
  createdAt!: Date;

  @UpdatedAt
  @Column(DataType.DATE)
  updatedAt!: Date;

  @BelongsTo(() => User, 'userId')
  user!: User;

  @BelongsToMany(() => StorageFile, () => ProductFile)
  files!: StorageFile[];

  @HasMany(() => ProductFile)
  productFiles!: ProductFile[];
}

export default Product;
