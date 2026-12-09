import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  CreatedAt,
  BelongsTo,
} from 'sequelize-typescript';
import { ScheduledTask } from './scheduled-task.model';
import { TaskWorker } from './task-worker.model';
import { ExecutionLogStatus } from '../../shared/enums/execution-log-status.enum';

@Table({
  tableName: 'task_execution_logs',
  timestamps: true,
  updatedAt: false,
  underscored: true,
  indexes: [
    {
      name: 'task_execution_logs_task_id_idx',
      fields: ['task_id'],
    },
    {
      name: 'task_execution_logs_worker_id_idx',
      fields: ['worker_id'],
    },
    {
      name: 'task_execution_logs_status_idx',
      fields: ['status'],
    },
    {
      name: 'task_execution_logs_execution_time_idx',
      fields: ['execution_time_ms'],
    },
    {
      name: 'task_execution_logs_created_at_idx',
      fields: ['created_at'],
    },
    {
      name: 'task_execution_logs_task_worker_idx',
      fields: ['task_id', 'worker_id'],
    },
    {
      name: 'task_execution_logs_task_status_idx',
      fields: ['task_id', 'status'],
    },
  ],
})
export class TaskExecutionLog extends Model<TaskExecutionLog> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id: string;

  @Column({ field: 'task_id', type: DataType.UUID, allowNull: false })
  taskId: string;

  @Column({ field: 'worker_id', type: DataType.UUID, allowNull: false })
  workerId: string;

  @Column({
    field: 'status',
    type: DataType.ENUM(...Object.values(ExecutionLogStatus)),
    allowNull: false,
  })
  status: ExecutionLogStatus;

  @Column({ field: 'execution_time_ms', type: DataType.INTEGER })
  executionTimeMs: number;

  @Column({ field: 'result', type: DataType.JSONB })
  result: any;

  @Column({ field: 'error', type: DataType.JSONB })
  error: any;

  @CreatedAt
  createdAt: Date;

  @BelongsTo(() => ScheduledTask, 'taskId')
  task: ScheduledTask;

  @BelongsTo(() => TaskWorker, 'workerId')
  worker: TaskWorker;
}
