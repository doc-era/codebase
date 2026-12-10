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
  HasOne,
} from 'sequelize-typescript';
import { SignatureRequest } from './signature-request.model';
import User from './user.model';
import { Signature } from './signature.model';
import BiometricVerification from './biometric-verification.model';
import SignatureImage from './signature-image.model';
import Customer from './customer.model';

export enum SignerStatus {
  PENDING = 'pending',
  SIGNED = 'signed',
  DECLINED = 'declined',
}

export interface SignatureRequestSignerAttributes {
  id: string;
  signatureRequestId: string;
  userId: string | null;
  customerId: string | null;
  biometricVerificationId: string | null;
  email: string;
  name: string;
  language?: Locale | null;
  isExternal: boolean;
  order: number;
  status: SignerStatus;
  accessToken: string | null;
  tokenExpiresAt: Date | null;
  signedAt: Date | null;
  declinedAt: Date | null;
  declineReason: string | null;
  notifiedAt: Date | null;
  signedDocumentNotifiedVersionId: string | null;
  signaturePageNumber: number | null;
  signaturePositionX: number | null;
  signaturePositionY: number | null;
  signatureWidth: number | null;
  signatureHeight: number | null;
  signatureImageId: string | null;
  label: string | null;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'signature_request_signers',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['signature_request_id'],
      name: 'signature_request_signers_request_id_idx',
    },
    {
      fields: ['user_id'],
      name: 'signature_request_signers_user_id_idx',
    },
    {
      fields: ['customer_id'],
      name: 'signature_request_signers_customer_id_idx',
    },
    {
      fields: ['email'],
      name: 'signature_request_signers_email_idx',
    },
    {
      fields: ['access_token'],
      name: 'signature_request_signers_access_token_idx',
    },
    {
      fields: ['status'],
      name: 'signature_request_signers_status_idx',
    },
    {
      fields: ['signature_request_id', 'order'],
      name: 'signature_request_signers_request_order_idx',
    },
    {
      fields: ['signature_image_id'],
      name: 'signature_request_signers_signature_image_id_idx',
    },
  ],
})
export class SignatureRequestSigner extends Model<SignatureRequestSignerAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => SignatureRequest)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'signature_request_id',
  })
  signatureRequestId!: string;

  @ForeignKey(() => User)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'user_id',
  })
  userId!: string | null;

  /** Set when the signer is a customer signing through the client portal. */
  @ForeignKey(() => Customer)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'customer_id',
  })
  customerId!: string | null;

  @ForeignKey(() => BiometricVerification)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'biometric_verification_id',
  })
  biometricVerificationId!: string | null;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(255),
  })
  email!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(255),
  })
  name!: string;

  /** Language of emails/pages for this signer; null = the organization's default. */
  @AllowNull(true)
  @Column({ type: DataType.STRING(5) })
  language!: Locale | null;

  @AllowNull(false)
  @Default(false)
  @Column({
    type: DataType.BOOLEAN,
    field: 'is_external',
  })
  isExternal!: boolean;

  @AllowNull(false)
  @Default(0)
  @Column({
    type: DataType.INTEGER,
  })
  order!: number;

  @AllowNull(false)
  @Default(SignerStatus.PENDING)
  @Column({
    type: DataType.ENUM(...Object.values(SignerStatus)),
  })
  status!: SignerStatus;

  @AllowNull(true)
  @Column({
    type: DataType.STRING(512),
    field: 'access_token',
  })
  accessToken!: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'token_expires_at',
  })
  tokenExpiresAt!: Date | null;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'signed_at',
  })
  signedAt!: Date | null;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'declined_at',
  })
  declinedAt!: Date | null;

  @AllowNull(true)
  @Column({
    type: DataType.TEXT,
    field: 'decline_reason',
  })
  declineReason!: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'notified_at',
  })
  notifiedAt!: Date | null;

  /**
   * Signed document version this signer was emailed about ("documento
   * pronto"), so a redelivered signed-document.generated does not email again.
   */
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'signed_document_notified_version_id',
  })
  signedDocumentNotifiedVersionId!: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.INTEGER,
    field: 'signature_page_number',
  })
  signaturePageNumber!: number | null;

  @AllowNull(true)
  @Column({
    type: DataType.DECIMAL(10, 2),
    field: 'signature_position_x',
  })
  signaturePositionX!: number | null;

  @AllowNull(true)
  @Column({
    type: DataType.DECIMAL(10, 2),
    field: 'signature_position_y',
  })
  signaturePositionY!: number | null;

  @AllowNull(true)
  @Default(200)
  @Column({
    type: DataType.DECIMAL(10, 2),
    field: 'signature_width',
  })
  signatureWidth!: number | null;

  @AllowNull(true)
  @Default(80)
  @Column({
    type: DataType.DECIMAL(10, 2),
    field: 'signature_height',
  })
  signatureHeight!: number | null;

  @ForeignKey(() => SignatureImage)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'signature_image_id',
  })
  signatureImageId!: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.STRING(255),
  })
  label!: string | null;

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
  @BelongsTo(() => SignatureRequest)
  signatureRequest!: SignatureRequest;

  @BelongsTo(() => User)
  user!: User;

  @BelongsTo(() => Customer)
  customer!: Customer | null;

  @BelongsTo(() => BiometricVerification)
  biometricVerification!: BiometricVerification;

  @BelongsTo(() => SignatureImage)
  signatureImage!: SignatureImage;

  @HasOne(() => Signature)
  signature!: Signature;
}

export default SignatureRequestSigner;
