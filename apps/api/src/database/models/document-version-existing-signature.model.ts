import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  AllowNull,
  CreatedAt,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import DocumentVersion from './document-version.model';

export interface DocumentVersionExistingSignatureAttributes {
  id: string;
  documentVersionId: string;
  signerName: string | null;
  signerOrganization: string | null;
  signingTime: Date | null;
  certificateIssuer: string | null;
  certificateSerialNumber: string | null;
  certificateValidFrom: Date | null;
  certificateValidTo: Date | null;
  signatureReason: string | null;
  signatureLocation: string | null;
  signatureContactInfo: string | null;
  signatureFieldName: string | null;
  metadata: Record<string, any> | null;
  extractionError: string | null;
  createdAt: Date;
}

@Table({
  tableName: 'document_version_existing_signatures',
  timestamps: false,
  underscored: true,
  indexes: [
    {
      fields: ['document_version_id'],
      name: 'document_version_existing_signatures_version_id_idx',
    },
    {
      fields: ['created_at'],
      name: 'document_version_existing_signatures_created_at_idx',
    },
    {
      fields: ['signing_time'],
      name: 'document_version_existing_signatures_signing_time_idx',
    },
  ],
})
export class DocumentVersionExistingSignature extends Model<DocumentVersionExistingSignatureAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => DocumentVersion)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'document_version_id',
  })
  documentVersionId!: string;

  @AllowNull(true)
  @Column({
    type: DataType.STRING(255),
    field: 'signer_name',
  })
  signerName!: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.STRING(255),
    field: 'signer_organization',
  })
  signerOrganization!: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'signing_time',
  })
  signingTime!: Date | null;

  @AllowNull(true)
  @Column({
    type: DataType.TEXT,
    field: 'certificate_issuer',
  })
  certificateIssuer!: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.STRING(255),
    field: 'certificate_serial_number',
  })
  certificateSerialNumber!: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'certificate_valid_from',
  })
  certificateValidFrom!: Date | null;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'certificate_valid_to',
  })
  certificateValidTo!: Date | null;

  @AllowNull(true)
  @Column({
    type: DataType.TEXT,
    field: 'signature_reason',
  })
  signatureReason!: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.TEXT,
    field: 'signature_location',
  })
  signatureLocation!: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.TEXT,
    field: 'signature_contact_info',
  })
  signatureContactInfo!: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.STRING(255),
    field: 'signature_field_name',
  })
  signatureFieldName!: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.JSONB,
    field: 'metadata',
  })
  metadata!: Record<string, any> | null;

  @AllowNull(true)
  @Column({
    type: DataType.TEXT,
    field: 'extraction_error',
  })
  extractionError!: string | null;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  createdAt!: Date;

  // Associations
  @BelongsTo(() => DocumentVersion)
  documentVersion!: DocumentVersion;
}

export default DocumentVersionExistingSignature;

