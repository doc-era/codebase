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
import Document from './document.model';
import DocumentVersion from './document-version.model';
import User from './user.model';
import { SuggestedDateStatus } from '../../shared/enums/suggested-date-status.enum';

export interface SuggestedDocumentDateAttributes {
  id: string;
  documentId: string;
  documentVersionId: string;
  suggestedDate: string;
  labelSuggestion: string;
  contextText?: string;
  confidenceScore: number;
  status: SuggestedDateStatus;
  rejectedReason?: string;
  acceptedAt?: Date;
  acceptedByUserId?: string;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'suggested_document_dates',
  timestamps: true,
  underscored: true,
  paranoid: false,
  indexes: [
    {
      fields: ['document_id'],
      name: 'suggested_document_dates_document_id_idx',
    },
    { fields: ['status'], name: 'suggested_document_dates_status_idx' },
    {
      fields: ['suggested_date'],
      name: 'suggested_document_dates_suggested_date_idx',
    },
    {
      fields: ['document_version_id'],
      name: 'suggested_document_dates_document_version_id_idx',
    },
  ],
})
export class SuggestedDocumentDate extends Model<SuggestedDocumentDateAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => Document)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'document_id',
  })
  documentId!: string;

  @ForeignKey(() => DocumentVersion)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'document_version_id',
  })
  documentVersionId!: string;

  @AllowNull(false)
  @Column({ type: DataType.DATEONLY, field: 'suggested_date' })
  suggestedDate!: string;

  @AllowNull(false)
  @Column({ type: DataType.STRING(255), field: 'label_suggestion' })
  labelSuggestion!: string;

  @AllowNull(true)
  @Column({ type: DataType.TEXT, field: 'context_text' })
  contextText?: string;

  @AllowNull(false)
  @Default(0.5)
  @Column({ type: DataType.DECIMAL(5, 2), field: 'confidence_score' })
  confidenceScore!: number;

  @AllowNull(false)
  @Default(SuggestedDateStatus.PENDING)
  @Column({
    type: DataType.ENUM(...Object.values(SuggestedDateStatus)),
    field: 'status',
  })
  status!: SuggestedDateStatus;

  @AllowNull(true)
  @Column({ type: DataType.TEXT, field: 'rejected_reason' })
  rejectedReason?: string;

  @AllowNull(true)
  @Column({ type: DataType.DATE, field: 'accepted_at' })
  acceptedAt?: Date;

  @ForeignKey(() => User)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'accepted_by_user_id',
  })
  acceptedByUserId?: string;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  createdAt!: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, field: 'updated_at' })
  updatedAt!: Date;

  // Associations
  @BelongsTo(() => Document, 'documentId')
  document!: Document;

  @BelongsTo(() => DocumentVersion, 'documentVersionId')
  documentVersion!: DocumentVersion;

  @BelongsTo(() => User, 'acceptedByUserId')
  acceptedBy?: User;
}

export default SuggestedDocumentDate;
