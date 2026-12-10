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
  DeletedAt,
  HasMany,
  HasOne,
  BeforeValidate,
} from 'sequelize-typescript';
import OrganizationMember from './organization-member.model';
import OrganizationPermissionSet from './organization-permission-set.model';
import OrganizationDepartment from './organization-department.model';
import Subscription from './subscription.model';

export interface OrganizationAttributes {
  id: string;
  name: string;
  slug: string;
  legalName?: string | null;
  document?: string | null;
  isActive: boolean;
  metadata: Record<string, any>;
  storageBytes?: number;
  lastStorageSyncAt?: Date | null;
  defaultLanguage: Locale;
  timezone: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

@Table({
  tableName: 'organizations',
  timestamps: true,
  paranoid: true,
  underscored: true,
  indexes: [
    { name: 'organizations_slug_unique', unique: true, fields: ['slug'] },
  ],
})
export class Organization extends Model<OrganizationAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(100),
    validate: {
      len: [2, 100],
      notEmpty: true,
    },
  })
  name!: string;

  /** Subdomain of the client portal; lowercase, unique (see shared/utils/slug). */
  @AllowNull(false)
  @Column({ type: DataType.STRING(40) })
  slug!: string;

  @AllowNull(true)
  @Column({
    type: DataType.STRING(200),
    field: 'legal_name',
  })
  legalName?: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.STRING(20),
  })
  document?: string | null;

  @AllowNull(false)
  @Default(true)
  @Column({
    type: DataType.BOOLEAN,
    field: 'is_active',
  })
  isActive!: boolean;

  @AllowNull(false)
  @Default({})
  @Column(DataType.JSONB)
  metadata!: Record<string, any>;

  @AllowNull(false)
  @Default(0)
  @Column({
    type: DataType.BIGINT,
    field: 'storage_bytes',
  })
  storageBytes!: number;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'last_storage_sync_at',
  })
  lastStorageSyncAt!: Date | null;

  /** Language of org-wide content (emails to customers/signers, portal default). */
  @AllowNull(false)
  @Default('pt-BR')
  @Column({ type: DataType.STRING(5), field: 'default_language' })
  defaultLanguage!: Locale;

  /** IANA time zone used to format dates in org-wide content. */
  @AllowNull(false)
  @Default('America/Sao_Paulo')
  @Column({ type: DataType.STRING(50) })
  timezone!: string;

  @CreatedAt
  @Column(DataType.DATE)
  createdAt!: Date;

  @UpdatedAt
  @Column(DataType.DATE)
  updatedAt!: Date;

  @DeletedAt
  @Column({
    type: DataType.DATE,
    field: 'deleted_at',
  })
  deletedAt?: Date | null;

  @HasMany(() => OrganizationMember)
  members!: OrganizationMember[];

  @HasMany(() => OrganizationPermissionSet)
  permissionSets!: OrganizationPermissionSet[];

  @HasMany(() => OrganizationDepartment)
  departments!: OrganizationDepartment[];

  @HasOne(() => Subscription)
  subscription!: Subscription;

  @BeforeValidate
  static ensureMetadata(organization: Organization): void {
    if (!organization.metadata) {
      organization.metadata = {};
    }
  }
}

export default Organization;
