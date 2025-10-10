import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { ScheduledTask } from '../../../database/models/scheduled-task.model';
import { TaskStatus } from '../../../shared/enums/task-status.enum';

type Params = {
  taskId: string;
};

type Response = {
  id: string;
  status: TaskStatus;
  retryCount: number;
  maxRetries: number;
  scheduledAt: Date;
};

@Injectable()
export class RetryTaskUseCase implements IUseCase<Params, Response> {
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

    const { taskId } = params;

    const task = await this.scheduledTaskModel.findByPk(taskId, {
      transaction,
    });

    if (!task) {
      throw new NotFoundException('Tarefa não encontrada');
    }

    if (task.status !== TaskStatus.FAILED) {
      throw new Error('Apenas tarefas falhadas podem ser reprocessadas');
    }

    if (task.retryCount >= task.maxRetries) {
      throw new Error('Número máximo de tentativas já foi atingido');
    }

    const newRetryCount = task.retryCount + 1;
    const newScheduledAt = new Date(
      Date.now() + Math.pow(2, newRetryCount) * 1000,
    ); // Exponential backoff

    await task.update(
      {
        status: TaskStatus.PENDING,
        retryCount: newRetryCount,
        scheduledAt: newScheduledAt,
        workerId: null,
        startedAt: null,
        completedAt: null,
        errorMessage: null,
      },
      { transaction },
    );

    return {
      id: task.id,
      status: task.status,
      retryCount: task.retryCount,
      maxRetries: task.maxRetries,
      scheduledAt: task.scheduledAt,
    };
  }
}
