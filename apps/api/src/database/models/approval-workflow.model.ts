import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  AllowNull,
  CreatedAt,
  UpdatedAt,
  ForeignKey,
  BelongsTo,
  HasMany,
} from 'sequelize-typescript';
import Document from './document.model';
import DocumentVersion from './document-version.model';
import ApprovalPolicy from './approval-policy.model';
import OrganizationMember from './organization-member.model';
import ApprovalWorkflowStep from './approval-workflow-step.model';

export enum ApprovalWorkflowStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  CANCELLED = 'cancelled',
}

export interface ApprovalWorkflowAttributes {
  id: string;
  documentId: string;
  documentVersionId: string;
  approvalPolicyId: string;
  status: ApprovalWorkflowStatus;
  currentStepOrder: number;
  initiatedByMemberId: string;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'approval_workflows',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['document_id'],
      name: 'approval_workflows_document_id_idx',
    },
    {
      fields: ['document_version_id'],
      name: 'approval_workflows_document_version_id_idx',
    },
    {
      fields: ['document_id', 'document_version_id'],
      name: 'approval_workflows_document_version_composite_idx',
    },
    {
      fields: ['approval_policy_id'],
      name: 'approval_workflows_policy_id_idx',
    },
    {
      fields: ['status'],
      name: 'approval_workflows_status_idx',
    },
    {
      fields: ['initiated_by_member_id'],
      name: 'approval_workflows_initiated_by_idx',
    },
  ],
})
export class ApprovalWorkflow extends Model<ApprovalWorkflowAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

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

  @ForeignKey(() => ApprovalPolicy)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'approval_policy_id',
  })
  approvalPolicyId!: string;

  @AllowNull(false)
  @Column({
    type: DataType.ENUM(...Object.values(ApprovalWorkflowStatus)),
  })
  status!: ApprovalWorkflowStatus;

  @AllowNull(false)
  @Column({
    type: DataType.INTEGER,
    field: 'current_step_order',
  })
  currentStepOrder!: number;

  @ForeignKey(() => OrganizationMember)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'initiated_by_member_id',
  })
  initiatedByMemberId!: string;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'completed_at',
  })
  completedAt!: Date | null;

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

  @BelongsTo(() => Document)
  document!: Document;

  @BelongsTo(() => DocumentVersion)
  documentVersion!: DocumentVersion;

  @BelongsTo(() => ApprovalPolicy)
  approvalPolicy!: ApprovalPolicy;

  @BelongsTo(() => OrganizationMember, 'initiatedByMemberId')
  initiatedBy!: OrganizationMember;

  @HasMany(() => ApprovalWorkflowStep)
  steps!: ApprovalWorkflowStep[];
}

export default ApprovalWorkflow;
