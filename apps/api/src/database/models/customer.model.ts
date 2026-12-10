import type { Locale } from '@doc-era/i18n';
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
  BelongsToMany,
  DefaultScope,
  Scopes,
  BeforeValidate,
} from 'sequelize-typescript';
import { Op } from 'sequelize';
import Organization from './organization.model';
import OrganizationMember from './organization-member.model';
import CustomerDocument from './customer-document.model';
import Document from './document.model';
import CustomerServiceFlow from './customer-service-flow.model';
import DocumentFolder from './document-folder.model';

export interface CustomerAttributes {
  id: string;
  organizationId: string;
  name: string;
  email: string | null;
  phone: string | null;
  document: string | null;
  isActive: boolean;
  createdByMemberId: string;
  metadata: Record<string, any>;
  folderId?: string | null;
  language?: Locale | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

@Table({
  tableName: 'customers',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['organization_id'],
      name: 'customers_organization_id_idx',
    },
    {
      unique: true,
      fields: ['organization_id', 'email'],
      name: 'customers_organization_email_unique',
      where: {
        email: { [Op.ne]: null },
      },
    },
    {
      unique: true,
      fields: ['organization_id', 'document'],
      name: 'customers_organization_document_unique',
      where: {
        document: { [Op.ne]: null },
      },
    },
    {
      fields: ['is_active'],
      name: 'customers_is_active_idx',
    },
    {
      fields: ['deleted_at'],
      name: 'customers_deleted_at_idx',
    },
    {
      fields: ['created_by_member_id'],
      name: 'customers_created_by_member_id_idx',
    },
    {
      fields: ['folder_id'],
      name: 'customers_folder_id_idx',
    },
  ],
})
@DefaultScope(() => ({
  where: { deletedAt: null },
}))
@Scopes(() => ({
  withDeleted: {},
  onlyDeleted: {
    where: { deletedAt: { [Op.ne]: null } },
  },
}))
export class Customer extends Model<CustomerAttributes> {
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

  @AllowNull(true)
  @Column({ type: DataType.STRING(255) })
  email!: string | null;

  @AllowNull(true)
  @Column({ type: DataType.STRING(50) })
  phone!: string | null;

  @AllowNull(true)
  @Column({ type: DataType.STRING(50) })
  document!: string | null;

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

  @AllowNull(false)
  @Default({})
  @Column({ type: DataType.JSONB })
  metadata!: Record<string, any>;

  /** Portal/email language; null = the organization's default. */
  @AllowNull(true)
  @Column({ type: DataType.STRING(5) })
  language!: Locale | null;

  @ForeignKey(() => DocumentFolder)
  @AllowNull(true)
  @Column({ type: DataType.UUID, field: 'folder_id' })
  folderId!: string | null;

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

  @BelongsTo(() => DocumentFolder, 'folderId')
  folder!: DocumentFolder | null;

  @BelongsToMany(() => Document, () => CustomerDocument)
  documents!: Document[];

  @HasMany(() => CustomerDocument)
  customerDocuments!: CustomerDocument[];

  // Customer Service Flows association (lazy import to avoid circular dependency)
  @HasMany(() => CustomerServiceFlow)
  customerServiceFlows!: CustomerServiceFlow[];

  // Data integrity hooks
  @BeforeValidate
  static ensureMetadata(customer: Customer): void {
    if (!customer.metadata) {
      customer.metadata = {};
    }
  }
}

export default Customer;
