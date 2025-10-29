import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  ForeignKey,
  BelongsTo,
  CreatedAt,
  UpdatedAt,
} from 'sequelize-typescript';
import { ApprovalPolicy } from './approval-policy.model';
import { DocumentType } from './document-type.model';

export interface ApprovalPolicyDocumentTypeAttributes {
  id: string;
  approvalPolicyId: string;
  documentTypeId: string;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'approval_policy_document_types',
  timestamps: true,
  underscored: true,
})
export class ApprovalPolicyDocumentType extends Model<ApprovalPolicyDocumentTypeAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id!: string;

  @ForeignKey(() => ApprovalPolicy)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  approvalPolicyId!: string;

  @ForeignKey(() => DocumentType)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  documentTypeId!: string;

  @CreatedAt
  createdAt!: Date;

  @UpdatedAt
  updatedAt!: Date;

  // Relations
  @BelongsTo(() => ApprovalPolicy)
  approvalPolicy!: ApprovalPolicy;

  @BelongsTo(() => DocumentType)
  documentType!: DocumentType;
}

export default ApprovalPolicyDocumentType;
