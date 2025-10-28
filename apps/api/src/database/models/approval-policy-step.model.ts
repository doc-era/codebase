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
import ApprovalPolicy from './approval-policy.model';

export interface ApprovalPolicyStepAttributes {
  id: string;
  approvalPolicyId: string;
  stepOrder: number;
  stepName: string;
  approverRoleIds: string[];
  isRequired: boolean;
  slaHours: number | null;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'approval_policy_steps',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      unique: true,
      fields: ['approval_policy_id', 'step_order'],
      name: 'approval_policy_steps_policy_order_unique',
    },
    {
      fields: ['approval_policy_id'],
      name: 'approval_policy_steps_policy_id_idx',
    },
  ],
})
export class ApprovalPolicyStep extends Model<ApprovalPolicyStepAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @ForeignKey(() => ApprovalPolicy)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'approval_policy_id',
  })
  approvalPolicyId!: string;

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

  @BelongsTo(() => ApprovalPolicy)
  policy!: ApprovalPolicy;
}

export default ApprovalPolicyStep;
