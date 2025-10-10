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
  BelongsTo,
  ForeignKey,
} from 'sequelize-typescript';
import { User } from './user.model';

export interface ShopeeCredentialAttributes {
  id: string;
  userId: string;
  appId: string;
  appSecret: string;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'shopee_credentials',
  timestamps: true,
  underscored: true,
  paranoid: false,
  indexes: [
    {
      unique: true,
      fields: ['user_id'],
      name: 'shopee_credentials_user_id_unique',
    },
    {
      fields: ['created_at'],
      name: 'shopee_credentials_created_at_idx',
    },
  ],
})
export class ShopeeCredential extends Model<ShopeeCredentialAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @ForeignKey(() => User)
  @AllowNull(false)
  @Unique
  @Column({
    type: DataType.UUID,
    field: 'user_id',
  })
  userId!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(255),
    field: 'app_id',
    validate: {
      notEmpty: true,
      len: [1, 255],
    },
  })
  appId!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(255),
    field: 'app_secret',
    validate: {
      notEmpty: true,
      len: [1, 255],
    },
  })
  appSecret!: string;

  @CreatedAt
  @Column(DataType.DATE)
  createdAt!: Date;

  @UpdatedAt
  @Column(DataType.DATE)
  updatedAt!: Date;

  @BelongsTo(() => User, 'userId')
  user!: User;
}

export default ShopeeCredential;
