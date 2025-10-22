import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { Op } from 'sequelize';
import { ScheduledTask } from '../../../database/models/scheduled-task.model';
import { TaskWorker } from '../../../database/models/task-worker.model';
import { TaskExecutionLog } from '../../../database/models/task-execution-log.model';
import { TaskType } from '../../../shared/enums/task-type.enum';
import { TaskStatus } from '../../../shared/enums/task-status.enum';
import { WorkerStatus } from '../../../shared/enums/worker-status.enum';
import { ExecutionLogStatus } from '../../../shared/enums/execution-log-status.enum';
import { ProcessDocumentOcrUseCase } from '../../organizations/modules/document-intelligence/useCases/process-document-ocr.useCase';
import { SendDocumentNotificationsUseCase } from '../../organizations/modules/documents/useCases/send-document-notifications.useCase';
import { ExtractDocumentDatesUseCase } from '../../organizations/modules/document-intelligence/useCases/extract-document-dates.useCase';

@Injectable()
export class TaskWorkerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TaskWorkerService.name);
  private workerId: string;
  private isRunning = false;

  constructor(
    @InjectModel(ScheduledTask)
    private readonly scheduledTaskModel: typeof ScheduledTask,
    @InjectModel(TaskWorker)
    private readonly taskWorkerModel: typeof TaskWorker,
    @InjectModel(TaskExecutionLog)
    private readonly taskExecutionLogModel: typeof TaskExecutionLog,
    private readonly sequelize: Sequelize,
    private readonly processDocumentOcrUseCase: ProcessDocumentOcrUseCase,
    private readonly sendDocumentNotificationsUseCase: SendDocumentNotificationsUseCase,
    private readonly extractDocumentDatesUseCase: ExtractDocumentDatesUseCase,
  ) {}

  async onModuleInit() {
    await this.registerWorker();
    this.logger.log('TaskWorkerService initialized');
  }

  async onModuleDestroy() {
    await this.unregisterWorker();
    this.logger.log('TaskWorkerService destroyed');
  }

  private async registerWorker(): Promise<void> {
    return this.sequelize.transaction(async (transaction) => {
      const worker = await this.taskWorkerModel.create(
        {
          workerName: `worker-${process.pid}-${Date.now()}`,
          status: WorkerStatus.ACTIVE,
          lastHeartbeat: new Date(),
          maxConcurrentTasks: 10,
          currentTasksCount: 0,
        },
        { transaction },
      );

      this.workerId = worker.id;
      this.logger.log(`Worker registered with ID: ${this.workerId}`);
    });
  }

  private async unregisterWorker(): Promise<void> {
    if (!this.workerId) return;

    return this.sequelize.transaction(async (transaction) => {
      await this.taskWorkerModel.update(
        { status: WorkerStatus.INACTIVE },
        {
          where: { id: this.workerId },
          transaction,
        },
      );

      this.logger.log(`Worker unregistered: ${this.workerId}`);
    });
  }

  @Cron(CronExpression.EVERY_30_SECONDS)
  async processTasks(): Promise<void> {
    if (this.isRunning) {
      this.logger.debug('Task processing already running, skipping...');
      return;
    }

    this.isRunning = true;

    try {
      await this.sequelize.transaction(async (transaction) => {
        await this.updateHeartbeat(transaction);
        await this.claimAndExecuteTasks(transaction);
      });
    } catch (error) {
      this.logger.error('Error processing tasks:', error);
    } finally {
      this.isRunning = false;
    }
  }

  private async updateHeartbeat(transaction: Transaction): Promise<void> {
    await this.taskWorkerModel.update(
      {
        lastHeartbeat: new Date(),
        currentTasksCount: await this.getCurrentLoad(),
      },
      {
        where: { id: this.workerId },
        transaction,
      },
    );
  }

  private async getCurrentLoad(): Promise<number> {
    const count = await this.scheduledTaskModel.count({
      where: {
        workerId: this.workerId,
        status: TaskStatus.PROCESSING,
      },
    });

    return count;
  }

  private async claimAndExecuteTasks(transaction: Transaction): Promise<void> {
    const tasks = await this.claimTasks(transaction);

    for (const task of tasks) {
      try {
        await this.executeTask(task, transaction);
      } catch (error) {
        this.logger.error(`Error executing task ${task.id}:`, error);
        await this.failTask(task, error.message, transaction);
      }
    }
  }

  private async claimTasks(transaction: Transaction): Promise<ScheduledTask[]> {
    const now = new Date();

    const tasks = await this.scheduledTaskModel.findAll({
      where: {
        status: TaskStatus.PENDING,
        scheduledAt: {
          [Op.lte]: now,
        },
      },
      order: [
        ['priority', 'DESC'],
        ['scheduledAt', 'ASC'],
      ],
      limit: 10,
      transaction,
      lock: true,
      skipLocked: true,
    });

    if (tasks.length === 0) {
      return [];
    }

    // Update tasks to processing status
    const taskIds = tasks.map((task) => task.id);
    await this.scheduledTaskModel.update(
      {
        status: TaskStatus.PROCESSING,
        workerId: this.workerId,
        startedAt: new Date(),
      },
      {
        where: { id: { [Op.in]: taskIds } },
        transaction,
      },
    );

    this.logger.log(`Claimed ${tasks.length} tasks for processing`);
    return tasks;
  }

  private async executeTask(
    task: ScheduledTask,
    transaction: Transaction,
  ): Promise<void> {
    const startTime = Date.now();
    const executionLog = await this.createExecutionLog(task, transaction);

    try {
      const result = await this.executeTaskHandler(task);
      const executionTime = Date.now() - startTime;

      await this.completeTask(task, result, executionTime, transaction);
      await this.updateExecutionLog(
        executionLog,
        ExecutionLogStatus.COMPLETED,
        result,
        executionTime,
        transaction,
      );

      this.logger.log(
        `Task ${task.id} completed successfully in ${executionTime}ms`,
      );
    } catch (error) {
      const executionTime = Date.now() - startTime;

      await this.failTask(task, error.message, transaction);
      await this.updateExecutionLog(
        executionLog,
        ExecutionLogStatus.FAILED,
        null,
        executionTime,
        transaction,
        error,
      );

      this.logger.error(`Task ${task.id} failed: ${error.message}`);
    }
  }

  private async createExecutionLog(
    task: ScheduledTask,
    transaction: Transaction,
  ): Promise<TaskExecutionLog> {
    return this.taskExecutionLogModel.create(
      {
        taskId: task.id,
        workerId: this.workerId,
        status: ExecutionLogStatus.STARTED,
        executionTimeMs: 0,
        result: null,
        error: null,
      },
      { transaction },
    );
  }

  private async updateExecutionLog(
    executionLog: TaskExecutionLog,
    status: ExecutionLogStatus,
    result: any,
    executionTimeMs: number,
    transaction: Transaction,
    error?: Error,
  ): Promise<void> {
    await executionLog.update(
      {
        status,
        executionTimeMs,
        result,
        error: error ? { message: error.message, stack: error.stack } : null,
      },
      { transaction },
    );
  }

  private async executeTaskHandler(task: ScheduledTask): Promise<any> {
    // This is where we'll implement the actual task handlers
    // For now, we'll simulate different task types
    switch (task.taskType) {
      case TaskType.SOCIAL_MEDIA_POST:
        return this.handleSocialMediaPost(task);
      case TaskType.EMAIL_CAMPAIGN:
        return this.handleEmailCampaign(task);
      case TaskType.DATA_EXPORT:
        return this.handleDataExport(task);
      case TaskType.SYSTEM_CLEANUP:
        return this.handleSystemCleanup(task);
      case TaskType.PROCESS_DOCUMENT_OCR:
        return this.handleDocumentOcr(task);
      case TaskType.SEND_DOCUMENT_NOTIFICATIONS:
        return this.handleSendDocumentNotifications(task);
      case TaskType.EXTRACT_DOCUMENT_DATES:
        return this.handleExtractDocumentDates(task);
      default:
        throw new Error(`Unknown task type: ${task.taskType}`);
    }
  }

  private async handleDocumentOcr(task: ScheduledTask): Promise<any> {
    const { documentVersionId, storageFileId, organizationId, mimeType } =
      task.payload;

    await this.processDocumentOcrUseCase.execute({
      documentVersionId,
      storageFileId,
      organizationId,
      mimeType,
    });

    return {
      message: 'Document OCR processed successfully',
      documentVersionId,
    };
  }

  private async handleSendDocumentNotifications(
    task: ScheduledTask,
  ): Promise<any> {
    const { documentId, organizationId, createdByMemberId } = task.payload;

    const result = await this.sendDocumentNotificationsUseCase.execute({
      documentId,
      organizationId,
      createdByMemberId,
    });

    return {
      message: 'Document notifications sent successfully',
      notificationsSent: result.notificationsSent,
      notificationsFailed: result.notificationsFailed,
      totalMembersWithAccess: result.totalMembersWithAccess,
    };
  }

  private async handleExtractDocumentDates(task: ScheduledTask): Promise<any> {
    const { documentVersionId, organizationId } = task.payload;

    const result = await this.extractDocumentDatesUseCase.execute({
      documentVersionId,
      organizationId,
    });

    return {
      message: 'Document dates extracted successfully',
      datesFound: result.datesFound,
      datesSaved: result.datesSaved,
    };
  }

  private async handleSocialMediaPost(_task: ScheduledTask): Promise<any> {
    // Simulate social media post processing
    return {
      message: 'Social media post published successfully',
      platform: 'twitter',
    };
  }

  private async handleEmailCampaign(_task: ScheduledTask): Promise<any> {
    // Simulate email campaign processing

    return { message: 'Email campaign sent successfully', recipients: 1000 };
  }

  private async handleDataExport(_task: ScheduledTask): Promise<any> {
    // Simulate data export processing
    return { message: 'Data export completed successfully', fileSize: '10MB' };
  }

  private async handleSystemCleanup(_task: ScheduledTask): Promise<any> {
    // Simulate system cleanup processing

    return {
      message: 'System cleanup completed successfully',
      cleanedFiles: 50,
    };
  }

  private async completeTask(
    task: ScheduledTask,
    result: any,
    executionTimeMs: number,
    transaction: Transaction,
  ): Promise<void> {
    await this.scheduledTaskModel.update(
      {
        status: TaskStatus.COMPLETED,
        completedAt: new Date(),
        payload: { ...task.payload, result, executionTimeMs },
      },
      {
        where: { id: task.id },
        transaction,
      },
    );
  }

  private async failTask(
    task: ScheduledTask,
    errorMessage: string,
    transaction: Transaction,
  ): Promise<void> {
    const shouldRetry = task.retryCount < task.maxRetries;
    const newStatus = shouldRetry ? TaskStatus.PENDING : TaskStatus.FAILED;
    const newScheduledAt = shouldRetry
      ? new Date(Date.now() + Math.pow(2, task.retryCount + 1) * 1000)
      : null;

    await this.scheduledTaskModel.update(
      {
        status: newStatus,
        retryCount: task.retryCount + 1,
        errorMessage,
        scheduledAt: newScheduledAt,
        workerId: shouldRetry ? null : task.workerId,
        startedAt: shouldRetry ? null : task.startedAt,
        completedAt: shouldRetry ? null : new Date(),
      },
      {
        where: { id: task.id },
        transaction,
      },
    );
  }
}
