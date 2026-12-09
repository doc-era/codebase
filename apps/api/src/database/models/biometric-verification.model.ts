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
} from 'sequelize-typescript';
import StorageFile from './storage-file.model';
import OrganizationMember from './organization-member.model';
import { SignatureRequestSigner } from './signature-request-signer.model';

export enum BiometricVerificationStatus {
  PENDING = 'pending',
  COMPLETED = 'completed',
  EXPIRED = 'expired',
  FAILED = 'failed',
}

export interface BiometricVerificationAttributes {
  id: string;
  token: string;
  documentPhotoFileId: string | null;
  selfiePhotoFileId: string | null;
  similarityScore: number | null;
  confidenceScore: number | null;
  isMatch: boolean | null;
  verificationStatus: BiometricVerificationStatus;
  usedAt: Date | null;
  expiresAt: Date;
  rekognitionResponse: Record<string, any> | null;
  ipAddress: string | null;
  userAgent: string | null;
  notificationSent: boolean;
  signatureRequestSignerId: string | null;
  organizationMemberId: string | null;
  consumedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'biometric_verifications',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['verification_status'],
      name: 'biometric_verifications_status_idx',
    },
    {
      fields: ['expires_at'],
      name: 'biometric_verifications_expires_at_idx',
    },
    {
      fields: ['used_at'],
      name: 'biometric_verifications_used_at_idx',
    },
    {
      fields: ['document_photo_file_id'],
      name: 'biometric_verifications_document_photo_idx',
    },
    {
      fields: ['selfie_photo_file_id'],
      name: 'biometric_verifications_selfie_photo_idx',
    },
  ],
})
export class BiometricVerification extends Model<BiometricVerificationAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(512),
    unique: true,
  })
  token!: string;

  @ForeignKey(() => StorageFile)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'document_photo_file_id',
  })
  documentPhotoFileId!: string | null;

  @ForeignKey(() => StorageFile)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'selfie_photo_file_id',
  })
  selfiePhotoFileId!: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.DECIMAL(5, 2),
    field: 'similarity_score',
  })
  similarityScore!: number | null;

  @AllowNull(true)
  @Column({
    type: DataType.DECIMAL(5, 2),
    field: 'confidence_score',
  })
  confidenceScore!: number | null;

  @AllowNull(true)
  @Column({
    type: DataType.BOOLEAN,
    field: 'is_match',
  })
  isMatch!: boolean | null;

  @AllowNull(false)
  @Default(BiometricVerificationStatus.PENDING)
  @Column({
    type: DataType.ENUM(...Object.values(BiometricVerificationStatus)),
    field: 'verification_status',
  })
  verificationStatus!: BiometricVerificationStatus;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'used_at',
  })
  usedAt!: Date | null;

  @AllowNull(false)
  @Column({
    type: DataType.DATE,
    field: 'expires_at',
  })
  expiresAt!: Date;

  @AllowNull(true)
  @Column({
    type: DataType.JSONB,
    field: 'rekognition_response',
  })
  rekognitionResponse!: Record<string, any> | null;

  @AllowNull(true)
  @Column({
    type: DataType.STRING(45),
    field: 'ip_address',
  })
  ipAddress!: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.TEXT,
    field: 'user_agent',
  })
  userAgent!: string | null;

  @AllowNull(false)
  @Default(false)
  @Column({
    type: DataType.BOOLEAN,
    field: 'notification_sent',
  })
  notificationSent!: boolean;

  // Subject the verification was generated for. Exactly one is set for new
  // verifications. No @ForeignKey/@BelongsTo on purpose (signers and members
  // already reference this table); the FK is declared on the column so the
  // schema drift check compares it with the migration.
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'signature_request_signer_id',
    references: { model: 'signature_request_signers', key: 'id' },
    onDelete: 'SET NULL',
  })
  signatureRequestSignerId!: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'organization_member_id',
    references: { model: 'organization_members', key: 'id' },
    onDelete: 'SET NULL',
  })
  organizationMemberId!: string | null;

  // Set when the verification is attached to its subject; a consumed
  // verification cannot be attached again.
  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'consumed_at',
  })
  consumedAt!: Date | null;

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
  @BelongsTo(() => StorageFile, 'documentPhotoFileId')
  documentPhotoFile!: StorageFile;

  @BelongsTo(() => StorageFile, 'selfiePhotoFileId')
  selfiePhotoFile!: StorageFile;

  @HasMany(() => OrganizationMember, 'biometricVerificationId')
  organizationMembers!: OrganizationMember[];

  @HasMany(() => SignatureRequestSigner, 'biometricVerificationId')
  signatureRequestSigners!: SignatureRequestSigner[];
}

export default BiometricVerification;
