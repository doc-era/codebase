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
import ApprovalWorkflow from './approval-workflow.model';
import ApprovalPolicyStep from './approval-policy-step.model';
import ApprovalAction from './approval-action.model';

export enum ApprovalWorkflowStepStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  SKIPPED = 'skipped',
}

export interface ApprovalWorkflowStepAttributes {
  id: string;
  approvalWorkflowId: string;
  approvalPolicyStepId: string;
  stepOrder: number;
  stepName: string;
  approverRoleIds: string[];
  status: ApprovalWorkflowStepStatus;
  isRequired: boolean;
  slaHours: number | null;
  dueAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'approval_workflow_steps',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['approval_workflow_id'],
      name: 'approval_workflow_steps_workflow_id_idx',
    },
    {
      unique: true,
      fields: ['approval_workflow_id', 'step_order'],
      name: 'approval_workflow_steps_workflow_order_unique',
    },
    {
      fields: ['status'],
      name: 'approval_workflow_steps_status_idx',
    },
  ],
})
export class ApprovalWorkflowStep extends Model<ApprovalWorkflowStepAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @ForeignKey(() => ApprovalWorkflow)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'approval_workflow_id',
  })
  approvalWorkflowId!: string;

  @ForeignKey(() => ApprovalPolicyStep)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'approval_policy_step_id',
  })
  approvalPolicyStepId!: string;

  @AllowNull(false)
  @Column({
    type: DataType.INTEGER,
    field: 'step_order',
  })
  stepOrder!: number;

  @AllowNull(false)
  @Column({
    type: DataType.STRING,
    field: 'step_name',
  })
  stepName!: string;

  @AllowNull(false)
  @Column({
    type: DataType.JSONB,
    field: 'approver_role_ids',
  })
  approverRoleIds!: string[];

  @AllowNull(false)
  @Default(ApprovalWorkflowStepStatus.PENDING)
  @Column({
    type: DataType.ENUM(...Object.values(ApprovalWorkflowStepStatus)),
  })
  status!: ApprovalWorkflowStepStatus;

  @AllowNull(false)
  @Default(true)
  @Column({
    type: DataType.BOOLEAN,
    field: 'is_required',
  })
  isRequired!: boolean;

  @AllowNull(true)
  @Column({
    type: DataType.INTEGER,
    field: 'sla_hours',
  })
  slaHours!: number | null;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'due_at',
  })
  dueAt!: Date | null;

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

  @BelongsTo(() => ApprovalWorkflow, 'approvalWorkflowId')
  workflow!: ApprovalWorkflow;

  @BelongsTo(() => ApprovalPolicyStep, 'approvalPolicyStepId')
  policyStep!: ApprovalPolicyStep;

  @HasMany(() => ApprovalAction, 'approvalWorkflowStepId')
  actions!: ApprovalAction[];
}

export default ApprovalWorkflowStep;
