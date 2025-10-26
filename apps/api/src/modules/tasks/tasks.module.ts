import { Module, forwardRef } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { ScheduleModule } from '@nestjs/schedule';
import { ScheduledTask } from '../../database/models/scheduled-task.model';
import { TaskWorker } from '../../database/models/task-worker.model';
import { TaskExecutionLog } from '../../database/models/task-execution-log.model';
import { OrganizationsModule } from '../organizations/organizations.module';

// Use Cases
import { ScheduleTaskUseCase } from './useCases/schedule-task.useCase';
import { CancelTaskUseCase } from './useCases/cancel-task.useCase';
import { RetryTaskUseCase } from './useCases/retry-task.useCase';
import { GetTasksUseCase } from './useCases/get-tasks.useCase';
import { GetTaskLogsUseCase } from './useCases/get-task-logs.useCase';
import { CleanupStaleTasksUseCase } from './useCases/cleanup-stale-tasks.useCase';

// Services
import { TaskWorkerService } from './services/task-worker.service';

@Module({
  imports: [
    SequelizeModule.forFeature([ScheduledTask, TaskWorker, TaskExecutionLog]),
    ScheduleModule.forRoot(),
    forwardRef(() => OrganizationsModule),
  ],
  providers: [
    // Use Cases
    ScheduleTaskUseCase,
    CancelTaskUseCase,
    RetryTaskUseCase,
    GetTasksUseCase,
    GetTaskLogsUseCase,
    CleanupStaleTasksUseCase,
    // Services
    TaskWorkerService,
  ],
  exports: [
    ScheduleTaskUseCase,
    CancelTaskUseCase,
    RetryTaskUseCase,
    GetTasksUseCase,
    GetTaskLogsUseCase,
    CleanupStaleTasksUseCase,
    TaskWorkerService,
  ],
})
export class TasksModule {}
