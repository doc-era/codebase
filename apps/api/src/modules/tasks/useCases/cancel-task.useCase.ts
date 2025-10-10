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
  cancelledAt: Date;
};

@Injectable()
export class CancelTaskUseCase implements IUseCase<Params, Response> {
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

    if (task.status === TaskStatus.PROCESSING) {
      throw new Error(
        'Não é possível cancelar uma tarefa que está sendo processada',
      );
    }

    if (task.status === TaskStatus.COMPLETED) {
      throw new Error('Não é possível cancelar uma tarefa já concluída');
    }

    if (task.status === TaskStatus.CANCELLED) {
      throw new Error('Tarefa já foi cancelada');
    }

    await task.update(
      {
        status: TaskStatus.CANCELLED,
        completedAt: new Date(),
      },
      { transaction },
    );

    return {
      id: task.id,
      status: task.status,
      cancelledAt: task.completedAt,
    };
  }
}
