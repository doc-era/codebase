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
import CustomerServiceFlow from './customer-service-flow.model';

export interface CustomerServiceFlowFinancialEntryAttributes {
  id: string;
  customerServiceFlowId: string;
  type: string;
  amount: string;
  currency: string;
  entryDate: string;
  description: string | null;
  reference: string | null;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'customer_service_flow_financial_entries',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['customer_service_flow_id'],
      name: 'csf_financial_entries_customer_service_flow_id_idx',
    },
    {
      fields: ['entry_date'],
      name: 'csf_financial_entries_entry_date_idx',
    },
  ],
})
export class CustomerServiceFlowFinancialEntry extends Model<CustomerServiceFlowFinancialEntryAttributes> {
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

  @AllowNull(false)
  @Column({ type: DataType.STRING(50) })
  type!: string;

  @AllowNull(false)
  @Column({ type: DataType.DECIMAL(15, 2) })
  amount!: string;

  @AllowNull(false)
  @Column({ type: DataType.STRING(3) })
  currency!: string;

  @AllowNull(false)
  @Column({ type: DataType.DATEONLY, field: 'entry_date' })
  entryDate!: string;

  @AllowNull(true)
  @Column({ type: DataType.TEXT })
  description!: string | null;

  @AllowNull(true)
  @Column({ type: DataType.STRING(255) })
  reference!: string | null;

  @CreatedAt
  @Column({ type: DataType.DATE })
  createdAt!: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE })
  updatedAt!: Date;

  @BelongsTo(() => CustomerServiceFlow)
  customerServiceFlow!: CustomerServiceFlow;
}

export default CustomerServiceFlowFinancialEntry;
