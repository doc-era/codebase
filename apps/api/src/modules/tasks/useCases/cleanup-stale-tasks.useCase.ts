import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { Op } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { ScheduledTask } from '../../../database/models/scheduled-task.model';
import { TaskWorker } from '../../../database/models/task-worker.model';
import { TaskStatus } from '../../../shared/enums/task-status.enum';
import { WorkerStatus } from '../../../shared/enums/worker-status.enum';

type Params = {
  staleTaskThresholdMinutes?: number;
  staleWorkerThresholdMinutes?: number;
};

type Response = {
  staleTasksReset: number;
  staleWorkersReset: number;
  cleanupAt: Date;
};

@Injectable()
export class CleanupStaleTasksUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(ScheduledTask)
    private readonly scheduledTaskModel: typeof ScheduledTask,
    @InjectModel(TaskWorker)
    private readonly taskWorkerModel: typeof TaskWorker,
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

    const { staleTaskThresholdMinutes = 30, staleWorkerThresholdMinutes = 5 } =
      params;

    const staleTaskThreshold = new Date(
      Date.now() - staleTaskThresholdMinutes * 60 * 1000,
    );
    const staleWorkerThreshold = new Date(
      Date.now() - staleWorkerThresholdMinutes * 60 * 1000,
    );

    // Reset stale processing tasks
    const staleTasksReset = await this.scheduledTaskModel.update(
      {
        status: TaskStatus.PENDING,
        workerId: null,
        startedAt: null,
        errorMessage: null,
      },
      {
        where: {
          status: TaskStatus.PROCESSING,
          startedAt: {
            [Op.lt]: staleTaskThreshold,
          },
        },
        transaction,
      },
    );

    // Reset stale workers
    const staleWorkersReset = await this.taskWorkerModel.update(
      {
        status: WorkerStatus.INACTIVE,
        lastHeartbeat: new Date(),
      },
      {
        where: {
          status: WorkerStatus.ACTIVE,
          lastHeartbeat: {
            [Op.lt]: staleWorkerThreshold,
          },
        },
        transaction,
      },
    );

    return {
      staleTasksReset: staleTasksReset[0],
      staleWorkersReset: staleWorkersReset[0],
      cleanupAt: new Date(),
    };
  }
}
