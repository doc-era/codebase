import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  CreatedAt,
  UpdatedAt,
  BelongsTo,
  HasMany,
} from 'sequelize-typescript';
import { TaskWorker } from './task-worker.model';
import { TaskExecutionLog } from './task-execution-log.model';
import { TaskType } from '../../shared/enums/task-type.enum';
import { TaskStatus } from '../../shared/enums/task-status.enum';

@Table({
  tableName: 'scheduled_tasks',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      name: 'scheduled_tasks_status_idx',
      fields: ['status'],
    },
    {
      name: 'scheduled_tasks_task_type_idx',
      fields: ['task_type'],
    },
    {
      name: 'scheduled_tasks_scheduled_at_idx',
      fields: ['scheduled_at'],
    },
    {
      name: 'scheduled_tasks_priority_idx',
      fields: ['priority'],
    },
    {
      name: 'scheduled_tasks_worker_id_idx',
      fields: ['worker_id'],
    },
    {
      name: 'scheduled_tasks_created_by_idx',
      fields: ['created_by'],
    },
    {
      name: 'scheduled_tasks_created_at_idx',
      fields: ['created_at'],
    },
    {
      name: 'scheduled_tasks_claiming_idx',
      fields: ['status', 'scheduled_at', 'priority'],
    },
    {
      name: 'scheduled_tasks_worker_status_idx',
      fields: ['worker_id', 'status'],
    },
  ],
})
export class ScheduledTask extends Model<ScheduledTask> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id: string;

  @Column({
    field: 'task_type',
    type: DataType.ENUM(...Object.values(TaskType)),
    allowNull: false,
  })
  taskType: TaskType;

  @Column({
    field: 'status',
    type: DataType.ENUM(...Object.values(TaskStatus)),
  })
  status: TaskStatus;

  @Column({ field: 'priority', type: DataType.INTEGER })
  priority: number;

  @Column({ field: 'scheduled_at', type: DataType.DATE, allowNull: false })
  scheduledAt: Date;

  @Column({ field: 'payload', type: DataType.JSONB })
  payload: any;

  @Column({ field: 'retry_count', type: DataType.INTEGER })
  retryCount: number;

  @Column({ field: 'max_retries', type: DataType.INTEGER })
  maxRetries: number;

  @Column({ field: 'worker_id', type: DataType.UUID })
  workerId: string;

  @Column({ field: 'started_at', type: DataType.DATE })
  startedAt: Date;

  @Column({ field: 'completed_at', type: DataType.DATE })
  completedAt: Date;

  @Column({ field: 'error_message', type: DataType.TEXT })
  errorMessage: string;

  @Column({ field: 'created_by', type: DataType.UUID, allowNull: false })
  createdBy: string;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;

  // No FK in the migrations (worker_id is a plain column).
  @BelongsTo(() => TaskWorker, { foreignKey: 'workerId', constraints: false })
  worker: TaskWorker;

  @HasMany(() => TaskExecutionLog, 'taskId')
  executionLogs: TaskExecutionLog[];
}
