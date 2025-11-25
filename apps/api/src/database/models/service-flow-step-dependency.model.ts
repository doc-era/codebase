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
import ServiceFlowStep from './service-flow-step.model';

export interface ServiceFlowStepDependencyAttributes {
  id: string;
  stepId: string;
  dependsOnStepId: string;
  createdAt: Date;
}

@Table({
  tableName: 'service_flow_step_dependencies',
  timestamps: false,
  underscored: true,
  indexes: [
    {
      fields: ['step_id'],
      name: 'service_flow_step_dependencies_step_id_idx',
    },
    {
      fields: ['depends_on_step_id'],
      name: 'service_flow_step_dependencies_depends_on_step_id_idx',
    },
    {
      unique: true,
      fields: ['step_id', 'depends_on_step_id'],
      name: 'service_flow_step_dependencies_unique',
    },
  ],
})
export class ServiceFlowStepDependency extends Model<ServiceFlowStepDependencyAttributes> {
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

  @ForeignKey(() => ServiceFlowStep)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'depends_on_step_id',
  })
  dependsOnStepId!: string;

  @CreatedAt
  @Column({ type: DataType.DATE })
  createdAt!: Date;

  // Associations
  @BelongsTo(() => ServiceFlowStep, 'stepId')
  step!: ServiceFlowStep;

  @BelongsTo(() => ServiceFlowStep, 'dependsOnStepId')
  dependsOnStep!: ServiceFlowStep;
}

export default ServiceFlowStepDependency;
