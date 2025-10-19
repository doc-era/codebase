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
import DocumentVersion from './document-version.model';
import { OcrStatus } from '../../shared/enums/ocr-status.enum';

export interface DocumentContentAttributes {
  id: string;
  documentVersionId: string;
  extractedText?: string;
  ocrStatus: OcrStatus;
  ocrConfidence?: number;
  pageCount?: number;
  language?: string;
  errorMessage?: string;
  processedAt?: Date;
  processingTimeMs?: number;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'document_contents',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['ocr_status'],
      name: 'document_contents_status_idx',
    },
  ],
})
export class DocumentContent extends Model<DocumentContentAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => DocumentVersion)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'document_version_id',
    unique: true,
  })
  documentVersionId!: string;

  @AllowNull(true)
  @Column({ type: DataType.TEXT, field: 'extracted_text' })
  extractedText?: string;

  @AllowNull(false)
  @Default(OcrStatus.PENDING)
  @Column({
    type: DataType.ENUM(...Object.values(OcrStatus)),
    field: 'ocr_status',
  })
  ocrStatus!: OcrStatus;

  @AllowNull(true)
  @Column({ type: DataType.DECIMAL(5, 2), field: 'ocr_confidence' })
  ocrConfidence?: number;

  @AllowNull(true)
  @Column({ type: DataType.INTEGER, field: 'page_count' })
  pageCount?: number;

  @AllowNull(true)
  @Default('pt-BR')
  @Column({ type: DataType.STRING(10) })
  language?: string;

  @AllowNull(true)
  @Column({ type: DataType.TEXT, field: 'error_message' })
  errorMessage?: string;

  @AllowNull(true)
  @Column({ type: DataType.DATE, field: 'processed_at' })
  processedAt?: Date;

  @AllowNull(true)
  @Column({ type: DataType.INTEGER, field: 'processing_time_ms' })
  processingTimeMs?: number;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  createdAt!: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, field: 'updated_at' })
  updatedAt!: Date;

  // Associations
  @BelongsTo(() => DocumentVersion, 'documentVersionId')
  documentVersion!: DocumentVersion;
}

export default DocumentContent;
