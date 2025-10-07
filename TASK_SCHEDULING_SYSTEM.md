# 🎯 Task Scheduling System - Implementation Plan

## 📋 System Overview

A scalable, race-condition-safe task scheduling system that supports multiple task types with extensible architecture for social media posts, email campaigns, and future task types.

---

## 🏗️ 1. Database Schema Design

### Core Tables

#### `scheduled_tasks`

```sql
-- Create custom enum for task types
CREATE TYPE task_type_enum AS ENUM (
  'social_media_post',
  'email_campaign',
  'notification',
  'data_export',
  'webhook_call',
  'file_processing',
  'report_generation'
);

-- Create custom enum for task status
CREATE TYPE task_status_enum AS ENUM (
  'pending',
  'processing',
  'completed',
  'failed',
  'cancelled'
);

CREATE TABLE scheduled_tasks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  task_type task_type_enum NOT NULL,
  status task_status_enum NOT NULL DEFAULT 'pending',
  priority INTEGER NOT NULL DEFAULT 5 CHECK (priority BETWEEN 1 AND 10),
  scheduled_at TIMESTAMP WITH TIME ZONE NOT NULL,
  started_at TIMESTAMP WITH TIME ZONE NULL,
  completed_at TIMESTAMP WITH TIME ZONE NULL,
  worker_id UUID NULL,
  payload JSONB NOT NULL,
  retry_count INTEGER NOT NULL DEFAULT 0,
  max_retries INTEGER NOT NULL DEFAULT 3,
  error_message TEXT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  created_by UUID NOT NULL REFERENCES users(id)
);

-- Indexes for performance
CREATE INDEX idx_scheduled_tasks_status_scheduled ON scheduled_tasks(status, scheduled_at) WHERE status = 'pending';
CREATE INDEX idx_scheduled_tasks_worker_id ON scheduled_tasks(worker_id) WHERE worker_id IS NOT NULL;
CREATE INDEX idx_scheduled_tasks_created_by ON scheduled_tasks(created_by);
CREATE INDEX idx_scheduled_tasks_task_type ON scheduled_tasks(task_type);
```

#### `task_workers`

```sql
-- Create custom enum for worker status
CREATE TYPE worker_status_enum AS ENUM (
  'active',
  'inactive',
  'maintenance',
  'error'
);

CREATE TABLE task_workers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  worker_name VARCHAR(100) NOT NULL UNIQUE,
  status worker_status_enum NOT NULL DEFAULT 'active',
  last_heartbeat TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  current_tasks_count INTEGER NOT NULL DEFAULT 0,
  max_concurrent_tasks INTEGER NOT NULL DEFAULT 5,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),

  CONSTRAINT valid_concurrent_tasks CHECK (current_tasks_count >= 0 AND current_tasks_count <= max_concurrent_tasks)
);

CREATE INDEX idx_task_workers_status ON task_workers(status);
CREATE INDEX idx_task_workers_heartbeat ON task_workers(last_heartbeat);
```

#### `task_execution_logs`

```sql
-- Create custom enum for execution log status
CREATE TYPE execution_log_status_enum AS ENUM (
  'started',
  'completed',
  'failed',
  'retrying'
);

CREATE TABLE task_execution_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  task_id UUID NOT NULL REFERENCES scheduled_tasks(id) ON DELETE CASCADE,
  worker_id UUID NOT NULL REFERENCES task_workers(id),
  status execution_log_status_enum NOT NULL,
  execution_time_ms INTEGER NOT NULL,
  error_details JSONB NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_task_execution_logs_task_id ON task_execution_logs(task_id);
CREATE INDEX idx_task_execution_logs_worker_id ON task_execution_logs(worker_id);
CREATE INDEX idx_task_execution_logs_created_at ON task_execution_logs(created_at);
```

### Adding New Task Types

To add new task types in the future, you can easily extend the enum:

```sql
-- Add new task types to the existing enum
ALTER TYPE task_type_enum ADD VALUE 'sms_notification';
ALTER TYPE task_type_enum ADD VALUE 'push_notification';
ALTER TYPE task_type_enum ADD VALUE 'data_sync';
```

**Note**: When adding new enum values, they are added at the end of the enum. PostgreSQL doesn't allow reordering enum values, but this doesn't affect functionality.

---

## 🔧 2. Task Type System (Generic & Extensible)

### Base Interfaces

```typescript
interface BaseTask {
  id: string;
  taskType: TaskType;
  status: TaskStatus;
  priority: number;
  scheduledAt: Date;
  payload: Record<string, any>;
  retryCount: number;
  maxRetries: number;
  workerId?: string;
  startedAt?: Date;
  completedAt?: Date;
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
}

enum TaskType {
  SOCIAL_MEDIA_POST = "social_media_post",
  EMAIL_CAMPAIGN = "email_campaign",
  NOTIFICATION = "notification",
  DATA_EXPORT = "data_export",
  WEBHOOK_CALL = "webhook_call",
  FILE_PROCESSING = "file_processing",
  REPORT_GENERATION = "report_generation",
  // Future task types can be added here
}

enum TaskStatus {
  PENDING = "pending",
  PROCESSING = "processing",
  COMPLETED = "completed",
  FAILED = "failed",
  CANCELLED = "cancelled",
}

enum WorkerStatus {
  ACTIVE = "active",
  INACTIVE = "inactive",
  MAINTENANCE = "maintenance",
  ERROR = "error",
}

enum ExecutionLogStatus {
  STARTED = "started",
  COMPLETED = "completed",
  FAILED = "failed",
  RETRYING = "retrying",
}

interface TaskResult {
  success: boolean;
  data?: any;
  error?: string;
  executionTimeMs: number;
}

interface ValidationResult {
  isValid: boolean;
  errors: string[];
}
```

### Task Handler Interface

```typescript
interface TaskHandler<T = any> {
  canHandle(taskType: TaskType): boolean;
  execute(task: BaseTask & { payload: T }): Promise<TaskResult>;
  validate(payload: T): ValidationResult;
  getEstimatedDuration(): number; // in milliseconds
  getRequiredResources(): ResourceRequirements;
}

interface ResourceRequirements {
  memoryMB: number;
  cpuPercent: number;
  timeoutMs: number;
}
```

---

## ⚡ 3. Race Condition Prevention & Transaction Handling

### NestJS Task Worker Service

```typescript
import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
  Inject,
} from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { Sequelize } from "sequelize-typescript";
import { Transaction } from "sequelize";
import { TaskSchedulerService } from "./task-scheduler.service";
import { TaskHandlerRegistry } from "./task-handler.registry";
import { IUseCase } from "../../shared/useCases/use_case.interface";
import { ScheduledTask } from "../models/scheduled-task.model";
import { TaskWorker } from "../models/task-worker.model";
import { TaskExecutionLog } from "../models/task-execution-log.model";

@Injectable()
export class TaskWorkerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TaskWorkerService.name);
  private workerId: string;
  private isRunning = false;
  private heartbeatInterval: NodeJS.Timeout;

  constructor(
    @Inject("SEQUELIZE")
    private readonly sequelize: Sequelize,
    private readonly taskScheduler: TaskSchedulerService,
    private readonly handlerRegistry: TaskHandlerRegistry
  ) {
    this.workerId = `worker-${process.pid}-${Date.now()}`;
  }

  async onModuleInit() {
    await this.registerWorker();
    await this.startProcessing();
  }

  async onModuleDestroy() {
    await this.stopProcessing();
    await this.unregisterWorker();
  }

  private async registerWorker(): Promise<void> {
    return this.sequelize.transaction(async (transaction) => {
      try {
        await TaskWorker.upsert(
          {
            id: this.workerId,
            workerName: `worker-${process.pid}`,
            status: "active",
            lastHeartbeat: new Date(),
            currentTasksCount: 0,
            maxConcurrentTasks: 5,
          },
          { transaction }
        );

        this.logger.log(`Worker ${this.workerId} registered successfully`);
      } catch (error) {
        this.logger.error("Failed to register worker:", error);
        throw error;
      }
    });
  }

  private async unregisterWorker(): Promise<void> {
    return this.sequelize.transaction(async (transaction) => {
      try {
        await TaskWorker.update(
          {
            status: "inactive",
            lastHeartbeat: new Date(),
          },
          {
            where: { id: this.workerId },
            transaction,
          }
        );

        this.logger.log(`Worker ${this.workerId} unregistered`);
      } catch (error) {
        this.logger.error("Failed to unregister worker:", error);
      }
    });
  }

  private async startProcessing(): Promise<void> {
    this.isRunning = true;
    this.startHeartbeat();
    this.logger.log("Task processing started");
  }

  private async stopProcessing(): Promise<void> {
    this.isRunning = false;
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }
    this.logger.log("Task processing stopped");
  }

  @Cron(CronExpression.EVERY_5_SECONDS)
  async processTasks(): Promise<void> {
    if (!this.isRunning) return;

    try {
      const task = await this.claimTask();
      if (!task) return;

      await this.executeTask(task);
    } catch (error) {
      this.logger.error("Error processing tasks:", error);
    }
  }

  private async claimTask(): Promise<BaseTask | null> {
    return this.sequelize.transaction(async (transaction) => {
      try {
        // Step 1: Check worker capacity
        const worker = await TaskWorker.findOne({
          where: { id: this.workerId, status: "active" },
          transaction,
          lock: true,
        });

        if (!worker) {
          return null;
        }

        if (worker.currentTasksCount >= worker.maxConcurrentTasks) {
          return null; // Worker at capacity
        }

        // Step 2: Claim the next available task atomically
        const task = await ScheduledTask.findOne({
          where: {
            status: "pending",
            scheduledAt: { [this.sequelize.Sequelize.Op.lte]: new Date() },
          },
          order: [
            ["priority", "DESC"],
            ["scheduledAt", "ASC"],
          ],
          transaction,
          lock: true,
          skipLocked: true,
        });

        if (!task) {
          return null; // No tasks available
        }

        // Update task status
        await task.update(
          {
            status: "processing",
            workerId: this.workerId,
            startedAt: new Date(),
          },
          { transaction }
        );

        // Step 3: Update worker task count
        await worker.increment("currentTasksCount", { transaction });
        await worker.update({ lastHeartbeat: new Date() }, { transaction });

        // Step 4: Log task start
        await TaskExecutionLog.create(
          {
            taskId: task.id,
            workerId: this.workerId,
            status: "started",
            executionTimeMs: 0,
          },
          { transaction }
        );

        return this.mapToBaseTask(task);
      } catch (error) {
        this.logger.error("Error claiming task:", error);
        throw error;
      }
    });
  }

  private async executeTask(task: BaseTask): Promise<void> {
    return this.sequelize.transaction(async (transaction) => {
      const startTime = Date.now();
      let result: TaskResult;

      try {
        this.logger.log(`Executing task ${task.id} of type ${task.taskType}`);

        const handler = this.handlerRegistry.getHandler(task.taskType);
        if (!handler) {
          throw new Error(`No handler found for task type: ${task.taskType}`);
        }

        result = await handler.execute(task);

        await this.completeTask(task.id, result, transaction);

        this.logger.log(`Task ${task.id} completed successfully`);
      } catch (error) {
        this.logger.error(`Task ${task.id} failed:`, error);

        result = {
          success: false,
          error: error.message,
          executionTimeMs: Date.now() - startTime,
        };

        await this.failTask(task.id, error, true, transaction);
      }
    });
  }

  private async completeTask(
    taskId: string,
    result: TaskResult,
    transaction: Transaction
  ): Promise<void> {
    try {
      // Step 1: Update task status
      const task = await ScheduledTask.findOne({
        where: { id: taskId, workerId: this.workerId },
        transaction,
      });

      if (!task) {
        throw new Error("Task not found or not owned by this worker");
      }

      await task.update(
        {
          status: result.success ? "completed" : "failed",
          completedAt: new Date(),
          errorMessage: result.error || null,
        },
        { transaction }
      );

      // Step 2: Update worker task count
      const worker = await TaskWorker.findByPk(this.workerId, {
        transaction,
      });
      if (worker) {
        await worker.decrement("currentTasksCount", { transaction });
        await worker.update({ lastHeartbeat: new Date() }, { transaction });
      }

      // Step 3: Log task completion
      await TaskExecutionLog.create(
        {
          taskId,
          workerId: this.workerId,
          status: result.success ? "completed" : "failed",
          executionTimeMs: result.executionTimeMs,
          errorDetails: result.error ? { message: result.error } : null,
        },
        { transaction }
      );
    } catch (error) {
      this.logger.error("Error completing task:", error);
      throw error;
    }
  }

  private async failTask(
    taskId: string,
    error: Error,
    shouldRetry: boolean = true,
    transaction: Transaction
  ): Promise<void> {
    try {
      // Step 1: Get current task info
      const task = await ScheduledTask.findOne({
        where: { id: taskId, workerId: this.workerId },
        transaction,
        lock: true,
      });

      if (!task) {
        throw new Error("Task not found or not owned by this worker");
      }

      const newRetryCount = task.retryCount + 1;
      const shouldRetryTask = shouldRetry && newRetryCount <= task.maxRetries;

      // Step 2: Update task status
      await task.update(
        {
          status: shouldRetryTask ? "pending" : "failed",
          retryCount: newRetryCount,
          errorMessage: error.message,
          workerId: null,
          startedAt: null,
        },
        { transaction }
      );

      // Step 3: Update worker task count
      const worker = await TaskWorker.findByPk(this.workerId, {
        transaction,
      });
      if (worker) {
        await worker.decrement("currentTasksCount", { transaction });
        await worker.update({ lastHeartbeat: new Date() }, { transaction });
      }

      // Step 4: Log task failure
      await TaskExecutionLog.create(
        {
          taskId,
          workerId: this.workerId,
          status: "failed",
          executionTimeMs: 0,
          errorDetails: {
            message: error.message,
            stack: error.stack,
            retryCount: newRetryCount,
            willRetry: shouldRetryTask,
          },
        },
        { transaction }
      );
    } catch (error) {
      this.logger.error("Error failing task:", error);
      throw error;
    }
  }

  private startHeartbeat(): void {
    this.heartbeatInterval = setInterval(async () => {
      try {
        await this.updateHeartbeat();
      } catch (error) {
        this.logger.error("Heartbeat update failed:", error);
      }
    }, 30000); // Every 30 seconds
  }

  private async updateHeartbeat(): Promise<void> {
    return this.sequelize.transaction(async (transaction) => {
      await TaskWorker.update(
        { lastHeartbeat: new Date() },
        {
          where: { id: this.workerId },
          transaction,
        }
      );
    });
  }

  private mapToBaseTask(task: any): BaseTask {
    return {
      id: task.id,
      taskType: task.task_type,
      status: task.status,
      priority: task.priority,
      scheduledAt: task.scheduled_at,
      payload: task.payload,
      retryCount: task.retry_count,
      maxRetries: task.max_retries,
      workerId: task.worker_id,
      startedAt: task.started_at,
      completedAt: task.completed_at,
      errorMessage: task.error_message,
      createdAt: task.created_at,
      updatedAt: task.updated_at,
      createdBy: task.created_by,
    };
  }
}
```

---

## 🏭 4. Scheduler Service Architecture

### Core Components

#### Task Scheduling Use Cases

```typescript
// ScheduleTaskUseCase
import { Injectable } from "@nestjs/common";
import { Sequelize } from "sequelize-typescript";
import { Inject } from "@nestjs/common";
import { Transaction } from "sequelize";
import { IUseCase } from "../../shared/useCases/use_case.interface";
import { ScheduledTask } from "../models/scheduled-task.model";
import { TaskHandlerRegistry } from "./task-handler.registry";

type Params = {
  taskType: string;
  priority?: number;
  scheduledAt: Date;
  payload: any;
  maxRetries?: number;
  createdBy: string;
};

type Response = {
  id: string;
  taskType: string;
  status: string;
  priority: number;
  scheduledAt: Date;
  payload: any;
  retryCount: number;
  maxRetries: number;
  createdBy: string;
  createdAt: Date;
};

@Injectable()
export class ScheduleTaskUseCase implements IUseCase<Params, Response> {
  constructor(
    @Inject("SEQUELIZE")
    private readonly sequelize: Sequelize,
    private readonly handlerRegistry: TaskHandlerRegistry
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const {
      taskType,
      priority = 5,
      scheduledAt,
      payload,
      maxRetries = 3,
      createdBy,
    } = params;

    // Validate task data
    const handler = this.handlerRegistry.getHandler(taskType);
    if (!handler) {
      throw new Error(`No handler found for task type: ${taskType}`);
    }

    const validation = handler.validate(payload);
    if (!validation.isValid) {
      throw new Error(`Validation failed: ${validation.errors.join(", ")}`);
    }

    // Create task
    const task = await ScheduledTask.create(
      {
        taskType,
        priority,
        scheduledAt,
        payload,
        maxRetries,
        createdBy,
        status: "pending",
        retryCount: 0,
      },
      { transaction }
    );

    return {
      id: task.id,
      taskType: task.taskType,
      status: task.status,
      priority: task.priority,
      scheduledAt: task.scheduledAt,
      payload: task.payload,
      retryCount: task.retryCount,
      maxRetries: task.maxRetries,
      createdBy: task.createdBy,
      createdAt: task.createdAt,
    };
  }
}
```

```typescript
// CancelTaskUseCase
import { Injectable, NotFoundException } from "@nestjs/common";
import { Sequelize } from "sequelize-typescript";
import { Inject } from "@nestjs/common";
import { Transaction } from "sequelize";
import { IUseCase } from "../../shared/useCases/use_case.interface";
import { ScheduledTask } from "../models/scheduled-task.model";

type Params = {
  taskId: string;
  userId: string;
};

type Response = {
  success: boolean;
  message: string;
};

@Injectable()
export class CancelTaskUseCase implements IUseCase<Params, Response> {
  constructor(
    @Inject("SEQUELIZE")
    private readonly sequelize: Sequelize
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const { taskId, userId } = params;

    const task = await ScheduledTask.findOne({
      where: {
        id: taskId,
        createdBy: userId,
        status: ["pending", "processing"],
      },
      transaction,
    });

    if (!task) {
      throw new NotFoundException("Task not found or cannot be cancelled");
    }

    await task.update(
      {
        status: "cancelled",
      },
      { transaction }
    );

    return {
      success: true,
      message: "Task cancelled successfully",
    };
  }
}
```

```typescript
// RetryTaskUseCase
import { Injectable, NotFoundException } from "@nestjs/common";
import { Sequelize } from "sequelize-typescript";
import { Inject } from "@nestjs/common";
import { Transaction } from "sequelize";
import { IUseCase } from "../../shared/useCases/use_case.interface";
import { ScheduledTask } from "../models/scheduled-task.model";

type Params = {
  taskId: string;
  userId: string;
};

type Response = {
  success: boolean;
  message: string;
};

@Injectable()
export class RetryTaskUseCase implements IUseCase<Params, Response> {
  constructor(
    @Inject("SEQUELIZE")
    private readonly sequelize: Sequelize
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const { taskId, userId } = params;

    const task = await ScheduledTask.findOne({
      where: {
        id: taskId,
        createdBy: userId,
        status: "failed",
      },
      transaction,
    });

    if (!task) {
      throw new NotFoundException("Task not found or cannot be retried");
    }

    await task.update(
      {
        status: "pending",
        retryCount: 0,
        workerId: null,
        startedAt: null,
        errorMessage: null,
      },
      { transaction }
    );

    return {
      success: true,
      message: "Task queued for retry",
    };
  }
}
```

```typescript
// GetTasksUseCase
import { Injectable } from "@nestjs/common";
import { Sequelize } from "sequelize-typescript";
import { Inject } from "@nestjs/common";
import { Transaction } from "sequelize";
import { IUseCase } from "../../shared/useCases/use_case.interface";
import { ScheduledTask } from "../models/scheduled-task.model";

type Params = {
  status?: string;
  taskType?: string;
  page?: number;
  limit?: number;
  createdBy?: string;
};

type Response = {
  tasks: any[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

@Injectable()
export class GetTasksUseCase implements IUseCase<Params, Response> {
  constructor(
    @Inject("SEQUELIZE")
    private readonly sequelize: Sequelize
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const { status, taskType, page = 1, limit = 20, createdBy } = params;
    const offset = (page - 1) * limit;

    const where: any = {};
    if (status) where.status = status;
    if (taskType) where.taskType = taskType;
    if (createdBy) where.createdBy = createdBy;

    const { count, rows: tasks } = await ScheduledTask.findAndCountAll({
      where,
      order: [["createdAt", "DESC"]],
      limit,
      offset,
      transaction,
    });

    return {
      tasks: tasks.map((task) => ({
        id: task.id,
        taskType: task.taskType,
        status: task.status,
        priority: task.priority,
        scheduledAt: task.scheduledAt,
        payload: task.payload,
        retryCount: task.retryCount,
        maxRetries: task.maxRetries,
        workerId: task.workerId,
        startedAt: task.startedAt,
        completedAt: task.completedAt,
        errorMessage: task.errorMessage,
        createdBy: task.createdBy,
        createdAt: task.createdAt,
        updatedAt: task.updatedAt,
      })),
      total: count,
      page,
      limit,
      totalPages: Math.ceil(count / limit),
    };
  }
}
```

```typescript
// GetTaskLogsUseCase
import { Injectable } from "@nestjs/common";
import { Sequelize } from "sequelize-typescript";
import { Inject } from "@nestjs/common";
import { Transaction } from "sequelize";
import { IUseCase } from "../../shared/useCases/use_case.interface";
import { TaskExecutionLog } from "../models/task-execution-log.model";

type Params = {
  taskId: string;
};

type Response = {
  logs: any[];
};

@Injectable()
export class GetTaskLogsUseCase implements IUseCase<Params, Response> {
  constructor(
    @Inject("SEQUELIZE")
    private readonly sequelize: Sequelize
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const { taskId } = params;

    const logs = await TaskExecutionLog.findAll({
      where: { taskId },
      order: [["createdAt", "ASC"]],
      transaction,
    });

    return {
      logs: logs.map((log) => ({
        id: log.id,
        taskId: log.taskId,
        workerId: log.workerId,
        status: log.status,
        executionTimeMs: log.executionTimeMs,
        errorDetails: log.errorDetails,
        createdAt: log.createdAt,
      })),
    };
  }
}
```

```typescript
// CleanupStaleTasksUseCase
import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { Sequelize } from "sequelize-typescript";
import { Inject } from "@nestjs/common";
import { Transaction } from "sequelize";
import { IUseCase } from "../../shared/useCases/use_case.interface";
import { ScheduledTask } from "../models/scheduled-task.model";

type Params = {};

type Response = {
  cleanedCount: number;
  message: string;
};

@Injectable()
export class CleanupStaleTasksUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(CleanupStaleTasksUseCase.name);

  constructor(
    @Inject("SEQUELIZE")
    private readonly sequelize: Sequelize
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const staleTime = new Date();
    staleTime.setMinutes(staleTime.getMinutes() - 30);

    const [affectedCount] = await ScheduledTask.update(
      {
        status: "pending",
        workerId: null,
        startedAt: null,
      },
      {
        where: {
          status: "processing",
          startedAt: { [this.sequelize.Sequelize.Op.lt]: staleTime },
        },
        transaction,
      }
    );

    this.logger.log(`Cleaned up ${affectedCount} stale tasks`);

    return {
      cleanedCount: affectedCount,
      message: `Cleaned up ${affectedCount} stale tasks`,
    };
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async runCleanup(): Promise<void> {
    try {
      await this.execute({});
    } catch (error) {
      this.logger.error("Cleanup process failed:", error);
    }
  }
}
```

---

## 🌐 5. API Endpoints

### Task Management

```typescript
// POST /api/tasks
interface CreateTaskRequest {
  taskType: TaskType;
  scheduledAt: Date;
  priority?: number;
  payload: Record<string, any>;
  maxRetries?: number;
  createdBy: string;
}

// GET /api/tasks
interface ListTasksRequest {
  status?: TaskStatus;
  taskType?: TaskType;
  page?: number;
  limit?: number;
  scheduledFrom?: Date;
  scheduledTo?: Date;
  createdBy?: string;
}

// PUT /api/tasks/:id/cancel
// DELETE /api/tasks/:id
// GET /api/tasks/:id/logs
// POST /api/tasks/:id/retry
```

### Worker Management

```typescript
// GET /api/workers/status
// POST /api/workers/register
// PUT /api/workers/:id/heartbeat
// GET /api/workers/:id/tasks
```

---

## 🎨 6. Frontend Components

### Task Scheduling Interface

```typescript
// TaskSchedulerForm component
interface TaskSchedulerFormProps {
  taskType: TaskType;
  onSubmit: (task: CreateTaskRequest) => void;
  onCancel: () => void;
}

// TaskList component
interface TaskListProps {
  tasks: ScheduledTask[];
  onCancel: (taskId: string) => void;
  onRetry: (taskId: string) => void;
  onViewLogs: (taskId: string) => void;
}

// TaskDetails component
interface TaskDetailsProps {
  task: ScheduledTask;
  logs: TaskExecutionLog[];
}
```

---

## 🔒 7. Scalability & Reliability

### Horizontal Scaling

- Multiple worker instances across different servers
- Database connection pooling
- Load balancer support
- Container orchestration ready (Docker/Kubernetes)

### Fault Tolerance

- Automatic retry with exponential backoff
- Dead letter queue for permanently failed tasks
- Worker failure detection and task reassignment
- Database transaction rollback on failures

### Monitoring & Observability

- Task execution metrics (success rate, average execution time)
- Worker performance tracking
- Error rate monitoring and alerting
- Queue depth monitoring
- Resource usage tracking

---

## 📊 8. Implementation Phases

### Phase 1: Core Infrastructure (Week 1-2)

1. Database schema creation and migrations
2. Basic task CRUD operations
3. Simple worker implementation with transaction handling
4. Race condition prevention mechanisms

### Phase 2: Task Types (Week 3-4)

1. Social media post handler implementation
2. Email campaign handler
3. Generic task type system
4. Validation framework

### Phase 3: Advanced Features (Week 5-6)

1. Priority queue system
2. Retry mechanisms with exponential backoff
3. Monitoring dashboard
4. Performance optimization

### Phase 4: Scalability (Week 7-8)

1. Multi-worker support
2. Load balancing
3. Auto-scaling based on queue depth
4. Production deployment and monitoring

---

## 🚀 Key Benefits

1. **Race Condition Safe**: Proper database transactions prevent duplicate task processing
2. **Horizontally Scalable**: Multiple workers can process tasks concurrently
3. **Fault Tolerant**: Automatic retry and recovery mechanisms
4. **Extensible**: Easy to add new task types without changing core system
5. **Observable**: Comprehensive logging and monitoring
6. **Resource Efficient**: Worker capacity management and task prioritization

---

## 🤔 Discussion Points

1. **Task Priority System**: Numeric priorities (1-10) vs categorical (high/medium/low)?
2. **Retry Strategy**: Exponential backoff vs fixed intervals?
3. **Worker Scaling**: Auto-scaling based on queue depth or manual configuration?
4. **Task Dependencies**: Do we need task chaining/dependencies in the future?
5. **Real-time Updates**: WebSocket for live task status or polling?
6. **Task Persistence**: How long to keep completed/failed tasks?
7. **Resource Limits**: Per-worker memory/CPU limits?
8. **Monitoring**: Which metrics are most important for your use case?

---

## 🔧 Next Steps

1. **Review and approve** this implementation plan
2. **Start with Phase 1**: Database schema and core infrastructure
3. **Implement transaction handling** for task claiming
4. **Create basic API endpoints** for task management
5. **Build frontend components** for task scheduling
6. **Add monitoring and logging** throughout the system

This system provides a solid foundation for scalable task scheduling with proper race condition handling and extensibility for future requirements.

---

## 🏗️ 9. Sequelize Models

### ScheduledTask Model

```typescript
import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  CreatedAt,
  UpdatedAt,
  BelongsTo,
  HasMany,
} from "sequelize-typescript";
import { TaskWorker } from "./task-worker.model";
import { TaskExecutionLog } from "./task-execution-log.model";

@Table({
  tableName: "scheduled_tasks",
  timestamps: true,
})
export class ScheduledTask extends Model<ScheduledTask> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @Column(
    DataType.ENUM(
      "social_media_post",
      "email_campaign",
      "data_export",
      "system_cleanup"
    )
  )
  taskType: string;

  @Column(
    DataType.ENUM("pending", "processing", "completed", "failed", "cancelled")
  )
  status: string;

  @Column(DataType.INTEGER)
  priority: number;

  @Column(DataType.DATE)
  scheduledAt: Date;

  @Column(DataType.JSONB)
  payload: any;

  @Column(DataType.INTEGER)
  retryCount: number;

  @Column(DataType.INTEGER)
  maxRetries: number;

  @Column(DataType.UUID)
  workerId: string;

  @Column(DataType.DATE)
  startedAt: Date;

  @Column(DataType.DATE)
  completedAt: Date;

  @Column(DataType.TEXT)
  errorMessage: string;

  @Column(DataType.UUID)
  createdBy: string;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;

  @BelongsTo(() => TaskWorker, "workerId")
  worker: TaskWorker;

  @HasMany(() => TaskExecutionLog, "taskId")
  executionLogs: TaskExecutionLog[];
}
```

### TaskWorker Model

```typescript
import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  CreatedAt,
  UpdatedAt,
  HasMany,
} from "sequelize-typescript";
import { ScheduledTask } from "./scheduled-task.model";
import { TaskExecutionLog } from "./task-execution-log.model";

@Table({
  tableName: "task_workers",
  timestamps: true,
})
export class TaskWorker extends Model<TaskWorker> {
  @PrimaryKey
  @Column(DataType.UUID)
  id: string;

  @Column(DataType.STRING)
  workerName: string;

  @Column(DataType.ENUM("active", "inactive", "error"))
  status: string;

  @Column(DataType.DATE)
  lastHeartbeat: Date;

  @Column(DataType.INTEGER)
  currentTasksCount: number;

  @Column(DataType.INTEGER)
  maxConcurrentTasks: number;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;

  @HasMany(() => ScheduledTask, "workerId")
  tasks: ScheduledTask[];

  @HasMany(() => TaskExecutionLog, "workerId")
  executionLogs: TaskExecutionLog[];
}
```

### TaskExecutionLog Model

```typescript
import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  CreatedAt,
  BelongsTo,
} from "sequelize-typescript";
import { ScheduledTask } from "./scheduled-task.model";
import { TaskWorker } from "./task-worker.model";

@Table({
  tableName: "task_execution_logs",
  timestamps: true,
})
export class TaskExecutionLog extends Model<TaskExecutionLog> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @Column(DataType.UUID)
  taskId: string;

  @Column(DataType.UUID)
  workerId: string;

  @Column(DataType.ENUM("started", "completed", "failed"))
  status: string;

  @Column(DataType.INTEGER)
  executionTimeMs: number;

  @Column(DataType.JSONB)
  errorDetails: any;

  @CreatedAt
  createdAt: Date;

  @BelongsTo(() => ScheduledTask, "taskId")
  task: ScheduledTask;

  @BelongsTo(() => TaskWorker, "workerId")
  worker: TaskWorker;
}
```

---

## 🏗️ 10. NestJS Integration

### Task Handler Registry

```typescript
import { Injectable } from "@nestjs/common";
import { TaskHandler } from "./interfaces/task-handler.interface";

@Injectable()
export class TaskHandlerRegistry {
  private handlers = new Map<TaskType, TaskHandler>();

  registerHandler(handler: TaskHandler): void {
    this.handlers.set(handler.taskType, handler);
  }

  getHandler(taskType: TaskType): TaskHandler | undefined {
    return this.handlers.get(taskType);
  }

  getAllHandlers(): TaskHandler[] {
    return Array.from(this.handlers.values());
  }
}
```

### Task Module

```typescript
import { Module } from "@nestjs/common";
import { ScheduleModule } from "@nestjs/schedule";
import { TaskWorkerService } from "./task-worker.service";
import { TaskHandlerRegistry } from "./task-handler.registry";

// Use Cases
import { ScheduleTaskUseCase } from "./useCases/schedule-task.useCase";
import { CancelTaskUseCase } from "./useCases/cancel-task.useCase";
import { RetryTaskUseCase } from "./useCases/retry-task.useCase";
import { GetTasksUseCase } from "./useCases/get-tasks.useCase";
import { GetTaskLogsUseCase } from "./useCases/get-task-logs.useCase";
import { CleanupStaleTasksUseCase } from "./useCases/cleanup-stale-tasks.useCase";

// Controllers
import { ScheduleTaskController } from "./controllers/schedule-task.controller";
import { CancelTaskController } from "./controllers/cancel-task.controller";
import { RetryTaskController } from "./controllers/retry-task.controller";
import { GetTasksController } from "./controllers/get-tasks.controller";
import { GetTaskLogsController } from "./controllers/get-task-logs.controller";

// Handlers
import { SocialMediaPostHandler } from "./handlers/social-media-post.handler";
import { EmailCampaignHandler } from "./handlers/email-campaign.handler";

@Module({
  imports: [
    ScheduleModule.forRoot(),
    // Import your database module here
  ],
  controllers: [
    ScheduleTaskController,
    CancelTaskController,
    RetryTaskController,
    GetTasksController,
    GetTaskLogsController,
  ],
  providers: [
    // Services
    TaskWorkerService,
    TaskHandlerRegistry,

    // Use Cases
    ScheduleTaskUseCase,
    CancelTaskUseCase,
    RetryTaskUseCase,
    GetTasksUseCase,
    GetTaskLogsUseCase,
    CleanupStaleTasksUseCase,

    // Handlers
    SocialMediaPostHandler,
    EmailCampaignHandler,
  ],
  exports: [TaskWorkerService, TaskHandlerRegistry],
})
export class TaskModule {}
```

### Task Controllers

```typescript
// ScheduleTaskController
import { Controller, Post, Body, HttpCode } from "@nestjs/common";
import { ApiTags, ApiOperation, ApiResponse } from "@nestjs/swagger";
import { ScheduleTaskUseCase } from "./useCases/schedule-task.useCase";
import { CreateTaskDto } from "./dto/create-task.dto";

@ApiTags("tasks")
@Controller("tasks")
export class ScheduleTaskController {
  constructor(private readonly scheduleTaskUseCase: ScheduleTaskUseCase) {}

  @Post()
  @HttpCode(201)
  @ApiOperation({ summary: "Schedule a new task" })
  @ApiResponse({ status: 201, description: "Task scheduled successfully" })
  async scheduleTask(@Body() createTaskDto: CreateTaskDto) {
    return this.scheduleTaskUseCase.execute(createTaskDto);
  }
}
```

```typescript
// CancelTaskController
import { Controller, Put, Param, Body, HttpCode } from "@nestjs/common";
import { ApiTags, ApiOperation, ApiResponse } from "@nestjs/swagger";
import { CancelTaskUseCase } from "./useCases/cancel-task.useCase";
import { CancelTaskDto } from "./dto/cancel-task.dto";

@ApiTags("tasks")
@Controller("tasks")
export class CancelTaskController {
  constructor(private readonly cancelTaskUseCase: CancelTaskUseCase) {}

  @Put(":id/cancel")
  @HttpCode(200)
  @ApiOperation({ summary: "Cancel a task" })
  @ApiResponse({ status: 200, description: "Task cancelled successfully" })
  async cancelTask(
    @Param("id") taskId: string,
    @Body() cancelTaskDto: CancelTaskDto
  ) {
    return this.cancelTaskUseCase.execute({
      taskId,
      userId: cancelTaskDto.userId,
    });
  }
}
```

```typescript
// RetryTaskController
import { Controller, Put, Param, Body, HttpCode } from "@nestjs/common";
import { ApiTags, ApiOperation, ApiResponse } from "@nestjs/swagger";
import { RetryTaskUseCase } from "./useCases/retry-task.useCase";
import { RetryTaskDto } from "./dto/retry-task.dto";

@ApiTags("tasks")
@Controller("tasks")
export class RetryTaskController {
  constructor(private readonly retryTaskUseCase: RetryTaskUseCase) {}

  @Put(":id/retry")
  @HttpCode(200)
  @ApiOperation({ summary: "Retry a failed task" })
  @ApiResponse({ status: 200, description: "Task queued for retry" })
  async retryTask(
    @Param("id") taskId: string,
    @Body() retryTaskDto: RetryTaskDto
  ) {
    return this.retryTaskUseCase.execute({
      taskId,
      userId: retryTaskDto.userId,
    });
  }
}
```

```typescript
// GetTasksController
import { Controller, Get, Query, HttpCode } from "@nestjs/common";
import { ApiTags, ApiOperation, ApiResponse } from "@nestjs/swagger";
import { GetTasksUseCase } from "./useCases/get-tasks.useCase";
import { TaskFiltersDto } from "./dto/task-filters.dto";

@ApiTags("tasks")
@Controller("tasks")
export class GetTasksController {
  constructor(private readonly getTasksUseCase: GetTasksUseCase) {}

  @Get()
  @HttpCode(200)
  @ApiOperation({ summary: "Get tasks with filters" })
  @ApiResponse({ status: 200, description: "Tasks retrieved successfully" })
  async getTasks(@Query() filters: TaskFiltersDto) {
    return this.getTasksUseCase.execute(filters);
  }
}
```

```typescript
// GetTaskLogsController
import { Controller, Get, Param, HttpCode } from "@nestjs/common";
import { ApiTags, ApiOperation, ApiResponse } from "@nestjs/swagger";
import { GetTaskLogsUseCase } from "./useCases/get-task-logs.useCase";

@ApiTags("tasks")
@Controller("tasks")
export class GetTaskLogsController {
  constructor(private readonly getTaskLogsUseCase: GetTaskLogsUseCase) {}

  @Get(":id/logs")
  @HttpCode(200)
  @ApiOperation({ summary: "Get task execution logs" })
  @ApiResponse({ status: 200, description: "Task logs retrieved successfully" })
  async getTaskLogs(@Param("id") taskId: string) {
    return this.getTaskLogsUseCase.execute({ taskId });
  }
}
```

### Required Dependencies

```json
{
  "dependencies": {
    "@nestjs/schedule": "^4.0.0",
    "cron": "^3.1.6"
  }
}
```

### Key Benefits of NestJS Integration

1. **Dependency Injection**: Automatic service registration and injection
2. **Cron Jobs**: Built-in scheduling with `@nestjs/schedule`
3. **Lifecycle Hooks**: Proper startup and shutdown handling
4. **Logging**: Integrated NestJS logger
5. **Validation**: Built-in DTO validation
6. **Swagger**: Automatic API documentation
7. **Testing**: Easy unit and integration testing
8. **Modularity**: Clean separation of concerns

This NestJS integration provides a production-ready task scheduling system that runs seamlessly within your existing API infrastructure.
