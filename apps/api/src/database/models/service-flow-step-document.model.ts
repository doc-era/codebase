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
import ServiceFlowStep from './service-flow-step.model';
import OrganizationMember from './organization-member.model';

export interface ServiceFlowStepDocumentAttributes {
  id: string;
  stepId: string;
  name: string;
  isRequired: boolean;
  createdByMemberId: string;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'service_flow_step_documents',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['step_id'],
      name: 'service_flow_step_documents_step_id_idx',
    },
    {
      fields: ['is_required'],
      name: 'service_flow_step_documents_is_required_idx',
    },
    {
      fields: ['created_by_member_id'],
      name: 'service_flow_step_documents_created_by_member_id_idx',
    },
  ],
})
export class ServiceFlowStepDocument extends Model<ServiceFlowStepDocumentAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => ServiceFlowStep)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'step_id',
  })
  stepId!: string;

  @AllowNull(false)
  @Column({ type: DataType.STRING(255) })
  name!: string;

  @AllowNull(false)
  @Default(false)
  @Column({
    type: DataType.BOOLEAN,
    field: 'is_required',
  })
  isRequired!: boolean;

  @ForeignKey(() => OrganizationMember)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'created_by_member_id',
  })
  createdByMemberId!: string;

  @CreatedAt
  @Column({ type: DataType.DATE })
  createdAt!: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE })
  updatedAt!: Date;

  // Associations
  @BelongsTo(() => ServiceFlowStep)
  step!: ServiceFlowStep;

  @BelongsTo(() => OrganizationMember, 'createdByMemberId')
  createdByMember!: OrganizationMember;
}

export default ServiceFlowStepDocument;
