import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { ScheduledTask } from '../../../database/models/scheduled-task.model';
import { TaskType } from '../../../shared/enums/task-type.enum';
import { TaskStatus } from '../../../shared/enums/task-status.enum';

type Params = {
  status?: TaskStatus;
  taskType?: TaskType;
  createdBy?: string;
  workerId?: string;
  limit?: number;
  offset?: number;
  orderBy?: 'createdAt' | 'scheduledAt' | 'priority';
  orderDirection?: 'ASC' | 'DESC';
};

type Response = {
  tasks: Array<{
    id: string;
    taskType: TaskType;
    status: TaskStatus;
    priority: number;
    scheduledAt: Date;
    payload: any;
    retryCount: number;
    maxRetries: number;
    workerId: string;
    startedAt: Date;
    completedAt: Date;
    errorMessage: string;
    createdBy: string;
    createdAt: Date;
    updatedAt: Date;
  }>;
  total: number;
  limit: number;
  offset: number;
};

@Injectable()
export class GetTasksUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(ScheduledTask)
    private readonly scheduledTaskModel: typeof ScheduledTask,
    private readonly sequelize: Sequelize,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const {
      status,
      taskType,
      createdBy,
      workerId,
      limit = 50,
      offset = 0,
      orderBy = 'createdAt',
      orderDirection = 'DESC',
    } = params;

    const where: any = {};

    if (status) {
      where.status = status;
    }

    if (taskType) {
      where.taskType = taskType;
    }

    if (createdBy) {
      where.createdBy = createdBy;
    }

    if (workerId) {
      where.workerId = workerId;
    }

    const { rows: tasks, count: total } =
      await this.scheduledTaskModel.findAndCountAll({
        where,
        limit,
        offset,
        order: [[orderBy, orderDirection]],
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
      total,
      limit,
      offset,
    };
  }
}
