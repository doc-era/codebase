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
import { SignatureRequestSigner } from './signature-request-signer.model';

export interface SignatureReminderSentAttributes {
  id: string;
  signatureRequestSignerId: string;
  sentAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'signature_reminder_sent',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['signature_request_signer_id'],
      name: 'signature_reminder_sent_signer_id_idx',
    },
    {
      fields: ['sent_at'],
      name: 'signature_reminder_sent_sent_at_idx',
    },
  ],
})
export class SignatureReminderSent extends Model<SignatureReminderSentAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => SignatureRequestSigner)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'signature_request_signer_id',
  })
  signatureRequestSignerId!: string;

  @AllowNull(false)
  @Default(DataType.NOW)
  @Column({ type: DataType.DATE, field: 'sent_at' })
  sentAt!: Date;

  @CreatedAt
  @Column({ type: DataType.DATE })
  createdAt!: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE })
  updatedAt!: Date;

  // Associations
  @BelongsTo(() => SignatureRequestSigner)
  signatureRequestSigner!: SignatureRequestSigner;
}

export default SignatureReminderSent;

