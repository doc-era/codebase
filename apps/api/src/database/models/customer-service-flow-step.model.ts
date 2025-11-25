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
  DefaultScope,
  Scopes,
} from 'sequelize-typescript';
import { Op } from 'sequelize';
import CustomerServiceFlow from './customer-service-flow.model';
import ServiceFlowStep from './service-flow-step.model';
import CustomerServiceFlowStepDocument from './customer-service-flow-step-document.model';

export interface CustomerServiceFlowStepAttributes {
  id: string;
  customerServiceFlowId: string;
  serviceFlowStepId: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

@Table({
  tableName: 'customer_service_flow_steps',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['customer_service_flow_id'],
      name: 'customer_service_flow_steps_customer_service_flow_id_idx',
    },
    {
      fields: ['service_flow_step_id'],
      name: 'customer_service_flow_steps_service_flow_step_id_idx',
    },
    {
      unique: true,
      fields: ['customer_service_flow_id', 'service_flow_step_id'],
      name: 'customer_service_flow_steps_unique',
    },
    {
      fields: ['deleted_at'],
      name: 'customer_service_flow_steps_deleted_at_idx',
    },
  ],
})
@DefaultScope(() => ({
  where: { deletedAt: null },
}))
@Scopes(() => ({
  withDeleted: {},
  onlyDeleted: {
    where: { deletedAt: { [Op.ne]: null } },
  },
}))
export class CustomerServiceFlowStep extends Model<CustomerServiceFlowStepAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => CustomerServiceFlow)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'customer_service_flow_id',
  })
  customerServiceFlowId!: string;

  @ForeignKey(() => ServiceFlowStep)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'service_flow_step_id',
  })
  serviceFlowStepId!: string;

  @CreatedAt
  @Column({ type: DataType.DATE })
  createdAt!: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE })
  updatedAt!: Date;

  @AllowNull(true)
  @Column({ type: DataType.DATE, field: 'deleted_at' })
  deletedAt!: Date | null;

  // Associations
  @BelongsTo(() => CustomerServiceFlow)
  customerServiceFlow!: CustomerServiceFlow;

  @BelongsTo(() => ServiceFlowStep)
  serviceFlowStep!: ServiceFlowStep;

  @HasMany(() => CustomerServiceFlowStepDocument)
  documents!: CustomerServiceFlowStepDocument[];
}

export default CustomerServiceFlowStep;

