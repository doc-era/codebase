import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { ScheduledTask } from '../../../database/models/scheduled-task.model';
import { TaskType } from '../../../shared/enums/task-type.enum';
import { TaskStatus } from '../../../shared/enums/task-status.enum';

type Params = {
  taskType: TaskType;
  scheduledAt: Date;
  payload: any;
  priority?: number;
  maxRetries?: number;
  createdBy?: string;
};

type Response = {
  id: string;
  taskType: TaskType;
  status: TaskStatus;
  scheduledAt: Date;
  priority: number;
  maxRetries: number;
  createdBy: string;
  createdAt: Date;
};

@Injectable()
export class ScheduleTaskUseCase implements IUseCase<Params, Response> {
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
      taskType,
      scheduledAt,
      payload,
      priority = 0,
      maxRetries = 3,
      createdBy,
    } = params;

    const task = await this.scheduledTaskModel.create(
      {
        taskType,
        status: TaskStatus.PENDING,
        scheduledAt,
        payload,
        priority,
        maxRetries,
        retryCount: 0,
        createdBy,
      },
      { transaction },
    );

    return {
      id: task.id,
      taskType: task.taskType,
      status: task.status,
      scheduledAt: task.scheduledAt,
      priority: task.priority,
      maxRetries: task.maxRetries,
      createdBy: task.createdBy,
      createdAt: task.createdAt,
    };
  }
}
