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
} from 'sequelize-typescript';
import ApprovalWorkflowStep from './approval-workflow-step.model';
import OrganizationMember from './organization-member.model';

export enum ApprovalActionType {
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

export interface ApprovalActionAttributes {
  id: string;
  approvalWorkflowStepId: string;
  approverMemberId: string;
  action: ApprovalActionType;
  comment: string | null;
  actionAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'approval_actions',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['approval_workflow_step_id'],
      name: 'approval_actions_step_id_idx',
    },
    {
      fields: ['approver_member_id'],
      name: 'approval_actions_approver_id_idx',
    },
    {
      unique: true,
      fields: ['approval_workflow_step_id', 'approver_member_id'],
      name: 'approval_actions_step_approver_unique',
    },
  ],
})
export class ApprovalAction extends Model<ApprovalActionAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @ForeignKey(() => ApprovalWorkflowStep)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'approval_workflow_step_id',
  })
  approvalWorkflowStepId!: string;

  @ForeignKey(() => OrganizationMember)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'approver_member_id',
  })
  approverMemberId!: string;

  @AllowNull(false)
  @Column({
    type: DataType.ENUM(...Object.values(ApprovalActionType)),
  })
  action!: ApprovalActionType;

  @AllowNull(true)
  @Column(DataType.TEXT)
  comment!: string | null;

  @AllowNull(false)
  @Column({
    type: DataType.DATE,
    field: 'action_at',
  })
  actionAt!: Date;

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

  @BelongsTo(() => ApprovalWorkflowStep)
  workflowStep!: ApprovalWorkflowStep;

  @BelongsTo(() => OrganizationMember)
  approver!: OrganizationMember;
}

export default ApprovalAction;
