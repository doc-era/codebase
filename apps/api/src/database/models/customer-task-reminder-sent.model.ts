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
import CustomerTask from './customer-task.model';

/** How many days before the due date the reminder was sent. */
export enum CustomerTaskReminderKind {
  DAYS_3 = 'days_3',
  DAYS_1 = 'days_1',
  DUE_DAY = 'due_day',
}

export interface CustomerTaskReminderSentAttributes {
  id: string;
  customerTaskId: string;
  kind: CustomerTaskReminderKind;
  sentAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

/** Dedup of task reminder emails: one row per (task, kind). */
@Table({
  tableName: 'customer_task_reminders_sent',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['customer_task_id', 'kind'],
      unique: true,
      name: 'customer_task_reminders_sent_task_kind_uniq',
    },
  ],
})
export class CustomerTaskReminderSent extends Model<CustomerTaskReminderSentAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => CustomerTask)
  @AllowNull(false)
  @Column({ type: DataType.UUID, field: 'customer_task_id' })
  customerTaskId!: string;

  // varchar + CHECK (customer_task_reminders_sent_kind_chk) in the DB.
  @AllowNull(false)
  @Column({
    type: DataType.STRING(20),
    validate: { isIn: [Object.values(CustomerTaskReminderKind)] },
  })
  kind!: CustomerTaskReminderKind;

  @AllowNull(false)
  @Default(DataType.NOW)
  @Column({ type: DataType.DATE, field: 'sent_at' })
  sentAt!: Date;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  createdAt!: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, field: 'updated_at' })
  updatedAt!: Date;

  @BelongsTo(() => CustomerTask, { onDelete: 'CASCADE' })
  customerTask!: CustomerTask;
}

export default CustomerTaskReminderSent;
