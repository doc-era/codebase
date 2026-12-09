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
import Customer from './customer.model';
import ServiceFlow from './service-flow.model';
import ServiceFlowStep from './service-flow-step.model';
import CustomerServiceFlowStep from './customer-service-flow-step.model';
import CustomerServiceFlowFinancialEntry from './customer-service-flow-financial-entry.model';
import DocumentFolder from './document-folder.model';

export interface CustomerServiceFlowAttributes {
  id: string;
  customerId: string;
  serviceFlowId: string;
  name: string;
  currentStepId: string | null;
  folderId?: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

@Table({
  tableName: 'customer_service_flows',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['customer_id'],
      name: 'customer_service_flows_customer_id_idx',
    },
    {
      fields: ['service_flow_id'],
      name: 'customer_service_flows_service_flow_id_idx',
    },
    {
      fields: ['current_step_id'],
      name: 'customer_service_flows_current_step_id_idx',
    },
    {
      fields: ['deleted_at'],
      name: 'customer_service_flows_deleted_at_idx',
    },
    {
      fields: ['folder_id'],
      name: 'customer_service_flows_folder_id_idx',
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
export class CustomerServiceFlow extends Model<CustomerServiceFlowAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => Customer)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'customer_id',
  })
  customerId!: string;

  @ForeignKey(() => ServiceFlow)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'service_flow_id',
  })
  serviceFlowId!: string;

  @AllowNull(false)
  @Column({ type: DataType.STRING(255) })
  name!: string;

  @ForeignKey(() => ServiceFlowStep)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'current_step_id',
  })
  currentStepId!: string | null;

  @ForeignKey(() => DocumentFolder)
  @AllowNull(true)
  @Column({ type: DataType.UUID, field: 'folder_id' })
  folderId!: string | null;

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
  @BelongsTo(() => Customer)
  customer!: Customer;

  @BelongsTo(() => ServiceFlow)
  serviceFlow!: ServiceFlow;

  @BelongsTo(() => ServiceFlowStep, 'currentStepId')
  currentStep!: ServiceFlowStep;

  @BelongsTo(() => DocumentFolder, 'folderId')
  folder!: DocumentFolder | null;

  @HasMany(() => CustomerServiceFlowStep)
  steps!: CustomerServiceFlowStep[];

  @HasMany(() => CustomerServiceFlowFinancialEntry)
  financialEntries!: CustomerServiceFlowFinancialEntry[];
}

export default CustomerServiceFlow;
