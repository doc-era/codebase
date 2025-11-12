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
  HasOne,
} from 'sequelize-typescript';
import Organization from './organization.model';
import Document from './document.model';
import DocumentVersion from './document-version.model';
import User from './user.model';
import { SignatureRequestSigner } from './signature-request-signer.model';
import { Signature } from './signature.model';
import { SignedDocumentVersion } from './signed-document-version.model';
import { SignatureRequestDecryptedFile } from './signature-request-decrypted-file.model';
import { SignatureBatch } from './signature-batch.model';

export enum SignatureRequestStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  EXPIRED = 'expired',
}

export enum SignatureFlowType {
  SEQUENTIAL = 'sequential',
  PARALLEL = 'parallel',
}

export interface SignatureRequestAttributes {
  id: string;
  organizationId: string;
  documentId: string;
  documentVersionId: string;
  requestedByUserId: string;
  batchId: string | null;
  status: SignatureRequestStatus;
  flowType: SignatureFlowType;
  message: string | null;
  pdfPassword: string | null;
  expiresAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
  cancelledByUserId: string | null;
  cancellationReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'signature_requests',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['organization_id'],
      name: 'signature_requests_organization_id_idx',
    },
    {
      fields: ['document_id'],
      name: 'signature_requests_document_id_idx',
    },
    {
      fields: ['document_version_id'],
      name: 'signature_requests_document_version_id_idx',
    },
    {
      fields: ['status'],
      name: 'signature_requests_status_idx',
    },
    {
      fields: ['requested_by_user_id'],
      name: 'signature_requests_requested_by_user_id_idx',
    },
  ],
})
export class SignatureRequest extends Model<SignatureRequestAttributes> {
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

  @ForeignKey(() => User)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'requested_by_user_id',
  })
  requestedByUserId!: string;

  @ForeignKey(() => SignatureBatch)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'batch_id',
  })
  batchId!: string | null;

  @AllowNull(false)
  @Default(SignatureRequestStatus.PENDING)
  @Column({
    type: DataType.ENUM(...Object.values(SignatureRequestStatus)),
  })
  status!: SignatureRequestStatus;

  @AllowNull(false)
  @Default(SignatureFlowType.PARALLEL)
  @Column({
    type: DataType.ENUM(...Object.values(SignatureFlowType)),
    field: 'flow_type',
  })
  flowType!: SignatureFlowType;

  @AllowNull(true)
  @Column({
    type: DataType.TEXT,
  })
  message!: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.TEXT,
    field: 'pdf_password',
  })
  pdfPassword!: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'expires_at',
  })
  expiresAt!: Date | null;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'completed_at',
  })
  completedAt!: Date | null;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'cancelled_at',
  })
  cancelledAt!: Date | null;

  @ForeignKey(() => User)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'cancelled_by_user_id',
  })
  cancelledByUserId!: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.TEXT,
    field: 'cancellation_reason',
  })
  cancellationReason!: string | null;

  @CreatedAt
  @Column({
    type: DataType.DATE,
    field: 'created_at',
  })
  createdAt!: Date;

  @UpdatedAt
  @Column({
    type: DataType.DATE,
    field: 'updated_at',
  })
  updatedAt!: Date;

  // Associations
  @BelongsTo(() => Organization)
  organization!: Organization;

  @BelongsTo(() => Document)
  document!: Document;

  @BelongsTo(() => DocumentVersion)
  documentVersion!: DocumentVersion;

  @BelongsTo(() => User, 'requestedByUserId')
  requestedBy!: User;

  @BelongsTo(() => User, 'cancelledByUserId')
  cancelledBy!: User;

  @BelongsTo(() => SignatureBatch, 'batchId')
  batch!: SignatureBatch;

  @HasMany(() => SignatureRequestSigner)
  signers!: SignatureRequestSigner[];

  @HasMany(() => Signature)
  signatures!: Signature[];

  @HasOne(() => SignedDocumentVersion)
  signedVersion!: SignedDocumentVersion;

  @HasOne(() => SignatureRequestDecryptedFile)
  decryptedFile!: SignatureRequestDecryptedFile;
}

export default SignatureRequest;
