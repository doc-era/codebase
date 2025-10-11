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
  Default,
} from 'sequelize-typescript';
import { Product } from './product.model';
import { StorageFile } from './storage-file.model';

export interface ProductFileAttributes {
  id: string;
  productId: string;
  fileId: string;
  fileOrder: number;
  isPrimary: boolean;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'product_files',
  timestamps: true,
  underscored: true,
  paranoid: false,
  indexes: [
    {
      fields: ['product_id'],
      name: 'product_files_product_id_idx',
    },
    {
      fields: ['file_id'],
      name: 'product_files_file_id_idx',
    },
    {
      fields: ['product_id', 'file_order'],
      name: 'product_files_product_order_idx',
    },
    {
      fields: ['is_primary'],
      name: 'product_files_is_primary_idx',
    },
    {
      unique: true,
      fields: ['product_id', 'file_id'],
      name: 'product_files_product_file_unique',
    },
  ],
})
export class ProductFile extends Model<ProductFileAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @ForeignKey(() => Product)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'product_id',
  })
  productId!: string;

  @ForeignKey(() => StorageFile)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'file_id',
  })
  fileId!: string;

  @AllowNull(false)
  @Default(0)
  @Column({
    type: DataType.INTEGER,
    field: 'file_order',
    validate: {
      min: 0,
    },
  })
  fileOrder!: number;

  @AllowNull(false)
  @Default(false)
  @Column({
    type: DataType.BOOLEAN,
    field: 'is_primary',
  })
  isPrimary!: boolean;

  @CreatedAt
  @Column(DataType.DATE)
  createdAt!: Date;

  @UpdatedAt
  @Column(DataType.DATE)
  updatedAt!: Date;

  @BelongsTo(() => Product, 'productId')
  product!: Product;

  @BelongsTo(() => StorageFile, 'fileId')
  file!: StorageFile;
}

export default ProductFile;
