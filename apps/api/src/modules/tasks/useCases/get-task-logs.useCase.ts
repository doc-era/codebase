import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { TaskExecutionLog } from '../../../database/models/task-execution-log.model';
import { ExecutionLogStatus } from '../../../shared/enums/execution-log-status.enum';

type Params = {
  taskId?: string;
  workerId?: string;
  status?: ExecutionLogStatus;
  limit?: number;
  offset?: number;
  orderBy?: 'createdAt' | 'executionTimeMs';
  orderDirection?: 'ASC' | 'DESC';
};

type Response = {
  logs: Array<{
    id: string;
    taskId: string;
    workerId: string;
    status: ExecutionLogStatus;
    executionTimeMs: number;
    result: any;
    error: any;
    createdAt: Date;
  }>;
  total: number;
  limit: number;
  offset: number;
};

@Injectable()
export class GetTaskLogsUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(TaskExecutionLog)
    private readonly taskExecutionLogModel: typeof TaskExecutionLog,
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
      taskId,
      workerId,
      status,
      limit = 50,
      offset = 0,
      orderBy = 'createdAt',
      orderDirection = 'DESC',
    } = params;

    const where: any = {};

    if (taskId) {
      where.taskId = taskId;
    }

    if (workerId) {
      where.workerId = workerId;
    }

    if (status) {
      where.status = status;
    }

    const { rows: logs, count: total } =
      await this.taskExecutionLogModel.findAndCountAll({
        where,
        limit,
        offset,
        order: [[orderBy, orderDirection]],
        transaction,
      });

    return {
      logs: logs.map((log) => ({
        id: log.id,
        taskId: log.taskId,
        workerId: log.workerId,
        status: log.status,
        executionTimeMs: log.executionTimeMs,
        result: log.result,
        error: log.error,
        createdAt: log.createdAt,
      })),
      total,
      limit,
      offset,
    };
  }
}
