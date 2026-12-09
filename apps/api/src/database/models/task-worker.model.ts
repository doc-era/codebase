import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  CreatedAt,
  UpdatedAt,
  HasMany,
} from 'sequelize-typescript';
import { ScheduledTask } from './scheduled-task.model';
import { TaskExecutionLog } from './task-execution-log.model';
import { WorkerStatus } from '../../shared/enums/worker-status.enum';

@Table({
  tableName: 'task_workers',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      name: 'task_workers_status_idx',
      fields: ['status'],
    },
    {
      name: 'task_workers_worker_name_idx',
      fields: ['worker_name'],
    },
    {
      name: 'task_workers_last_heartbeat_idx',
      fields: ['last_heartbeat'],
    },
    {
      name: 'task_workers_created_at_idx',
      fields: ['created_at'],
    },
    {
      name: 'task_workers_updated_at_idx',
      fields: ['updated_at'],
    },
  ],
})
export class TaskWorker extends Model<TaskWorker> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id: string;

  @Column({
    field: 'worker_name',
    type: DataType.STRING,
    allowNull: false,
    unique: true,
  })
  workerName: string;

  @Column({ type: DataType.ENUM(...Object.values(WorkerStatus)) })
  status: WorkerStatus;

  @Column({ field: 'last_heartbeat', type: DataType.DATE })
  lastHeartbeat: Date;

  @Column({ field: 'current_tasks_count', type: DataType.INTEGER })
  currentTasksCount: number;

  @Column({ field: 'max_concurrent_tasks', type: DataType.INTEGER })
  maxConcurrentTasks: number;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;

  // No FK in the migrations (worker_id is a plain column).
  @HasMany(() => ScheduledTask, { foreignKey: 'workerId', constraints: false })
  tasks: ScheduledTask[];

  @HasMany(() => TaskExecutionLog, 'workerId')
  executionLogs: TaskExecutionLog[];
}
