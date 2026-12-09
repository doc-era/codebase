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
import { SignatureRequestSigner } from './signature-request-signer.model';

export enum AccessCodeType {
  SIGNING = 'signing',
  DOWNLOAD = 'download',
  DOWNLOAD_SESSION = 'download_session',
}

export interface SignatureAccessCodeAttributes {
  id: string;
  signerId: string;
  accessCode: string;
  codeType: AccessCodeType;
  expiresAt: Date;
  usedAt: Date | null;
  sessionToken: string | null;
  sessionExpiresAt: Date | null;
  sessionUsedAt: Date | null;
  ipAddress: string | null;
  failedAttempts: number;
  createdAt: Date;
}

@Table({
  tableName: 'signature_access_codes',
  timestamps: false,
  underscored: true,
  indexes: [
    {
      fields: ['signer_id', 'code_type'],
      name: 'signature_access_codes_signer_type_idx',
    },
    {
      fields: ['access_code'],
      name: 'signature_access_codes_code_idx',
    },
    {
      fields: ['expires_at'],
      name: 'signature_access_codes_expires_idx',
    },
    {
      fields: ['session_token'],
      name: 'signature_access_codes_session_token_idx',
    },
    {
      // One unused code per signer and type: requesting a new code marks
      // the previous one used first.
      unique: true,
      fields: ['signer_id', 'code_type'],
      name: 'signature_access_codes_active_unique_idx',
      where: { used_at: null },
    },
  ],
})
export class SignatureAccessCode extends Model<SignatureAccessCodeAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => SignatureRequestSigner)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'signer_id',
  })
  signerId!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(64),
    field: 'access_code',
  })
  accessCode!: string;

  @AllowNull(false)
  @Column({
    type: DataType.ENUM(...Object.values(AccessCodeType)),
    field: 'code_type',
  })
  codeType!: AccessCodeType;

  @AllowNull(false)
  @Column({
    type: DataType.DATE,
    field: 'expires_at',
  })
  expiresAt!: Date;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'used_at',
  })
  usedAt!: Date | null;

  @AllowNull(true)
  @Column({
    type: DataType.STRING(512),
    field: 'session_token',
  })
  sessionToken!: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'session_expires_at',
  })
  sessionExpiresAt!: Date | null;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'session_used_at',
  })
  sessionUsedAt!: Date | null;

  @AllowNull(true)
  @Column({
    type: DataType.STRING(45),
    field: 'ip_address',
  })
  ipAddress!: string | null;

  @AllowNull(false)
  @Default(0)
  @Column({
    type: DataType.INTEGER,
    field: 'failed_attempts',
  })
  failedAttempts!: number;

  @CreatedAt
  @Column({
    type: DataType.DATE,
    field: 'created_at',
  })
  createdAt!: Date;

  // Associations
  @BelongsTo(() => SignatureRequestSigner)
  signer!: SignatureRequestSigner;
}

export default SignatureAccessCode;
