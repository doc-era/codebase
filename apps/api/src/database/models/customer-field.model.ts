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
  DefaultScope,
  Scopes,
} from 'sequelize-typescript';
import { Op } from 'sequelize';
import Organization from './organization.model';
import OrganizationMember from './organization-member.model';
import Customer from './customer.model';

export enum CustomerFieldType {
  TEXT = 'text',
  NUMBER = 'number',
  DATE = 'date',
  BOOLEAN = 'boolean',
  SELECT = 'select',
  TEXTAREA = 'textarea',
}

export interface CustomerFieldAttributes {
  id: string;
  organizationId: string;
  name: string;
  key: string;
  type: CustomerFieldType;
  isRequired: boolean;
  defaultValue: string | null;
  options: string[] | null;
  validationRules: Record<string, any> | null;
  displayOrder: number;
  isActive: boolean;
  createdByMemberId: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

@Table({
  tableName: 'customer_fields',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['organization_id'],
      name: 'customer_fields_organization_id_idx',
    },
    {
      unique: true,
      fields: ['organization_id', 'key'],
      name: 'customer_fields_organization_key_unique',
    },
    {
      fields: ['is_active'],
      name: 'customer_fields_is_active_idx',
    },
    {
      fields: ['display_order'],
      name: 'customer_fields_display_order_idx',
    },
    {
      fields: ['deleted_at'],
      name: 'customer_fields_deleted_at_idx',
    },
  ],
})
@DefaultScope(() => ({
  where: { deletedAt: null, isActive: true },
  order: [['display_order', 'ASC']],
}))
@Scopes(() => ({
  withDeleted: {},
  onlyDeleted: {
    where: { deletedAt: { [Op.ne]: null } },
  },
  all: {
    where: {},
  },
}))
export class CustomerField extends Model<CustomerFieldAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => Organization)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'organization_id',
  })
  organizationId!: string;

  @AllowNull(false)
  @Column({ type: DataType.STRING(255) })
  name!: string;

  @AllowNull(false)
  @Column({ type: DataType.STRING(100) })
  key!: string;

  @AllowNull(false)
  @Column({
    type: DataType.ENUM(...Object.values(CustomerFieldType)),
  })
  type!: CustomerFieldType;

  @AllowNull(false)
  @Default(false)
  @Column({
    type: DataType.BOOLEAN,
    field: 'is_required',
  })
  isRequired!: boolean;

  @AllowNull(true)
  @Column({
    type: DataType.TEXT,
    field: 'default_value',
  })
  defaultValue!: string | null;

  @AllowNull(true)
  @Column({ type: DataType.JSONB })
  options!: string[] | null;

  @AllowNull(true)
  @Column({
    type: DataType.JSONB,
    field: 'validation_rules',
  })
  validationRules!: Record<string, any> | null;

  @AllowNull(false)
  @Default(0)
  @Column({
    type: DataType.INTEGER,
    field: 'display_order',
  })
  displayOrder!: number;

  @AllowNull(false)
  @Default(true)
  @Column({
    type: DataType.BOOLEAN,
    field: 'is_active',
  })
  isActive!: boolean;

  @ForeignKey(() => OrganizationMember)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'created_by_member_id',
  })
  createdByMemberId!: string;

  @CreatedAt
  @Column({ type: DataType.DATE })
  createdAt!: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE })
  updatedAt!: Date;

  @AllowNull(true)
  @Column({ type: DataType.DATE, field: 'deleted_at' })
  deletedAt!: Date | null;

  // Associations
  @BelongsTo(() => Organization)
  organization!: Organization;

  @BelongsTo(() => OrganizationMember, 'createdByMemberId')
  createdByMember!: OrganizationMember;
}

export default CustomerField;

