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
import Organization from './organization.model';
import Customer from './customer.model';
import Document from './document.model';
import OrganizationMember from './organization-member.model';
import CustomerAccount from './customer-account.model';

export enum CustomerTaskStatus {
  OPEN = 'open',
  DONE = 'done',
  CANCELLED = 'cancelled',
}

export enum CustomerTaskRecurrence {
  NONE = 'none',
  MONTHLY = 'monthly',
  QUARTERLY = 'quarterly',
  YEARLY = 'yearly',
}

export interface CustomerTaskAttributes {
  id: string;
  organizationId: string;
  customerId: string;
  title: string;
  description: string | null;
  /** 'YYYY-MM-DD' */
  dueDate: string;
  recurrence: CustomerTaskRecurrence;
  status: CustomerTaskStatus;
  documentId: string | null;
  /** The first task's id; a new series sets it to its own id. */
  seriesId: string;
  nextTaskId: string | null;
  completedAt: Date | null;
  completedByMemberId: string | null;
  completedByCustomerAccountId: string | null;
  cancelledAt: Date | null;
  createdByMemberId: string;
  createdAt: Date;
  updatedAt: Date;
}

/** A task the firm gave a client, shown in the portal; may repeat. */
@Table({
  tableName: 'customer_tasks',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['next_task_id'],
      unique: true,
      name: 'customer_tasks_next_task_id_uniq',
    },
    {
      fields: ['organization_id', 'customer_id', 'status', 'due_date'],
      name: 'customer_tasks_org_customer_status_due_idx',
    },
    {
      fields: ['series_id'],
      name: 'customer_tasks_series_id_idx',
    },
    {
      fields: ['status', 'due_date'],
      name: 'customer_tasks_status_due_idx',
    },
  ],
})
export class CustomerTask extends Model<CustomerTaskAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => Organization)
  @AllowNull(false)
  @Column({ type: DataType.UUID, field: 'organization_id' })
  organizationId!: string;

  @ForeignKey(() => Customer)
  @AllowNull(false)
  @Column({ type: DataType.UUID, field: 'customer_id' })
  customerId!: string;

  @AllowNull(false)
  @Column({ type: DataType.STRING(200) })
  title!: string;

  @AllowNull(true)
  @Column({ type: DataType.TEXT })
  description!: string | null;

  @AllowNull(false)
  @Column({ type: DataType.DATEONLY, field: 'due_date' })
  dueDate!: string;

  // varchar + CHECK (customer_tasks_recurrence_chk) in the DB.
  @AllowNull(false)
  @Default(CustomerTaskRecurrence.NONE)
  @Column({
    type: DataType.STRING(20),
    validate: { isIn: [Object.values(CustomerTaskRecurrence)] },
  })
  recurrence!: CustomerTaskRecurrence;

  // varchar + CHECK (customer_tasks_status_chk) in the DB.
  @AllowNull(false)
  @Default(CustomerTaskStatus.OPEN)
  @Column({
    type: DataType.STRING(20),
    validate: { isIn: [Object.values(CustomerTaskStatus)] },
  })
  status!: CustomerTaskStatus;

  @ForeignKey(() => Document)
  @AllowNull(true)
  @Column({ type: DataType.UUID, field: 'document_id' })
  documentId!: string | null;

  @AllowNull(false)
  @Column({ type: DataType.UUID, field: 'series_id' })
  seriesId!: string;

  @ForeignKey(() => CustomerTask)
  @AllowNull(true)
  @Column({ type: DataType.UUID, field: 'next_task_id' })
  nextTaskId!: string | null;

  @AllowNull(true)
  @Column({ type: DataType.DATE, field: 'completed_at' })
  completedAt!: Date | null;

  @ForeignKey(() => OrganizationMember)
  @AllowNull(true)
  @Column({ type: DataType.UUID, field: 'completed_by_member_id' })
  completedByMemberId!: string | null;

  @ForeignKey(() => CustomerAccount)
  @AllowNull(true)
  @Column({ type: DataType.UUID, field: 'completed_by_customer_account_id' })
  completedByCustomerAccountId!: string | null;

  @AllowNull(true)
  @Column({ type: DataType.DATE, field: 'cancelled_at' })
  cancelledAt!: Date | null;

  @ForeignKey(() => OrganizationMember)
  @AllowNull(false)
  @Column({ type: DataType.UUID, field: 'created_by_member_id' })
  createdByMemberId!: string;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  createdAt!: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, field: 'updated_at' })
  updatedAt!: Date;

  @BelongsTo(() => Organization, { onDelete: 'CASCADE' })
  organization!: Organization;

  @BelongsTo(() => Customer, { onDelete: 'CASCADE' })
  customer!: Customer;

  @BelongsTo(() => Document, { foreignKey: 'documentId', onDelete: 'SET NULL' })
  document!: Document | null;

  @BelongsTo(() => CustomerTask, {
    foreignKey: 'nextTaskId',
    onDelete: 'SET NULL',
  })
  nextTask!: CustomerTask | null;

  @BelongsTo(() => OrganizationMember, {
    foreignKey: 'completedByMemberId',
    onDelete: 'RESTRICT',
  })
  completedByMember!: OrganizationMember | null;

  @BelongsTo(() => CustomerAccount, {
    foreignKey: 'completedByCustomerAccountId',
    onDelete: 'RESTRICT',
  })
  completedByCustomerAccount!: CustomerAccount | null;

  @BelongsTo(() => OrganizationMember, {
    foreignKey: 'createdByMemberId',
    onDelete: 'RESTRICT',
  })
  createdByMember!: OrganizationMember;
}

export default CustomerTask;
