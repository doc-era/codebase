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
import { SignatureRequest } from './signature-request.model';
import { SignatureRequestSigner } from './signature-request-signer.model';
import User from './user.model';

export enum SignatureAuthMethod {
  EMAIL_PASSWORD = 'email_password',
  CERTIFICATE = 'certificate',
  EXTERNAL_EMAIL_CODE = 'external_email_code',
  PORTAL_SESSION = 'portal_session',
}

export interface SignatureAttributes {
  id: string;
  signatureRequestId: string;
  signerId: string;
  userId: string | null;
  authenticationMethod: SignatureAuthMethod;
  certificateId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  geolocation: Record<string, any> | null;
  metadata: Record<string, any> | null;
  additionalValidation: Record<string, any> | null;
  createdAt: Date;
}

@Table({
  tableName: 'signatures',
  timestamps: false,
  underscored: true,
  indexes: [
    {
      fields: ['signature_request_id'],
      name: 'signatures_request_id_idx',
    },
    {
      fields: ['signer_id'],
      name: 'signatures_signer_id_idx',
      unique: true,
    },
    {
      fields: ['user_id'],
      name: 'signatures_user_id_idx',
    },
    {
      fields: ['created_at'],
      name: 'signatures_created_at_idx',
    },
  ],
})
export class Signature extends Model<SignatureAttributes> {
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

  @ForeignKey(() => SignatureRequestSigner)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'signer_id',
  })
  signerId!: string;

  @ForeignKey(() => User)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'user_id',
  })
  userId!: string | null;

  @AllowNull(false)
  @Default(SignatureAuthMethod.EMAIL_PASSWORD)
  @Column({
    type: DataType.ENUM(...Object.values(SignatureAuthMethod)),
    field: 'authentication_method',
  })
  authenticationMethod!: SignatureAuthMethod;

  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'certificate_id',
  })
  certificateId!: string | null;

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

  @AllowNull(true)
  @Column({
    type: DataType.JSONB,
  })
  geolocation!: Record<string, any> | null;

  @AllowNull(true)
  @Column({
    type: DataType.JSONB,
  })
  metadata!: Record<string, any> | null;

  @AllowNull(true)
  @Column({
    type: DataType.JSONB,
    field: 'additional_validation',
  })
  additionalValidation!: Record<string, any> | null;

  @CreatedAt
  @Column({
    type: DataType.DATE,
    field: 'created_at',
    allowNull: false,
    // Mirrors the migration's DEFAULT CURRENT_TIMESTAMP (the model has
    // timestamps: false, so Sequelize does not fill it in).
    defaultValue: DataType.NOW,
  })
  createdAt!: Date;

  // Associations
  @BelongsTo(() => SignatureRequest)
  signatureRequest!: SignatureRequest;

  @BelongsTo(() => SignatureRequestSigner)
  signer!: SignatureRequestSigner;

  @BelongsTo(() => User)
  user!: User;
}

export default Signature;
