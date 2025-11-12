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
import Organization from './organization.model';
import User from './user.model';
import { SignatureRequest } from './signature-request.model';

export interface SignatureBatchAttributes {
  id: string;
  organizationId: string;
  createdByUserId: string;
  totalDocuments: number;
  metadata: Record<string, any> | null;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'signature_batches',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['organization_id'],
      name: 'signature_batches_organization_id_idx',
    },
    {
      fields: ['created_by_user_id'],
      name: 'signature_batches_created_by_user_id_idx',
    },
    {
      fields: ['created_at'],
      name: 'signature_batches_created_at_idx',
    },
  ],
})
export class SignatureBatch extends Model<SignatureBatchAttributes> {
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

  @ForeignKey(() => User)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'created_by_user_id',
  })
  createdByUserId!: string;

  @AllowNull(false)
  @Column({
    type: DataType.INTEGER,
    field: 'total_documents',
  })
  totalDocuments!: number;

  @AllowNull(true)
  @Column({
    type: DataType.JSONB,
  })
  metadata!: Record<string, any> | null;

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

  @BelongsTo(() => User, 'createdByUserId')
  createdBy!: User;

  @HasMany(() => SignatureRequest)
  signatureRequests!: SignatureRequest[];
}

export default SignatureBatch;
