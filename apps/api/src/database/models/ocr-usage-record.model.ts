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
} from 'sequelize-typescript';
import Organization from './organization.model';
import DocumentVersion from './document-version.model';

export interface OcrUsageRecordAttributes {
  id: string;
  organizationId: string;
  documentVersionId: string;
  pageCount: number;
  processedAt: Date;
  billingPeriodStart: Date;
  billingPeriodEnd: Date;
  syncedToStripe: boolean;
  syncedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'ocr_usage_records',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['organization_id', 'billing_period_start', 'billing_period_end'],
      name: 'ocr_usage_organization_period_idx',
    },
    {
      fields: ['synced_to_stripe', 'organization_id'],
      name: 'ocr_usage_stripe_sync_idx',
    },
  ],
})
export class OcrUsageRecord extends Model<OcrUsageRecordAttributes> {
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

  @ForeignKey(() => DocumentVersion)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'document_version_id',
  })
  documentVersionId!: string;

  @AllowNull(false)
  @Column({ type: DataType.INTEGER, field: 'page_count' })
  pageCount!: number;

  @AllowNull(false)
  @Default(DataType.NOW)
  @Column({ type: DataType.DATE, field: 'processed_at' })
  processedAt!: Date;

  @AllowNull(false)
  @Column({ type: DataType.DATEONLY, field: 'billing_period_start' })
  billingPeriodStart!: Date;

  @AllowNull(false)
  @Column({ type: DataType.DATEONLY, field: 'billing_period_end' })
  billingPeriodEnd!: Date;

  @AllowNull(false)
  @Default(false)
  @Column({ type: DataType.BOOLEAN, field: 'synced_to_stripe' })
  syncedToStripe!: boolean;

  @AllowNull(true)
  @Column({ type: DataType.DATE, field: 'synced_at' })
  syncedAt?: Date;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  createdAt!: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, field: 'updated_at' })
  updatedAt!: Date;

  // Associations
  @BelongsTo(() => Organization, 'organizationId')
  organization!: Organization;

  @BelongsTo(() => DocumentVersion, 'documentVersionId')
  documentVersion!: DocumentVersion;
}

export default OcrUsageRecord;
