import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Notification from '../../../../../database/models/notification.model';

type Params = {
  organizationId: string;
  currentMemberId: string;
};

type Response = {
  updatedCount: number;
};

@Injectable()
export class MarkAllAsReadUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Notification)
    private readonly notificationModel: typeof Notification,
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

    const { organizationId, currentMemberId } = params;

    // Mark all unread notifications for this member as read
    const [updatedCount] = await this.notificationModel.update(
      { readAt: new Date() },
      {
        where: {
          organizationId,
          targetMemberId: currentMemberId,
          readAt: null,
        },
        transaction,
      },
    );

    return {
      updatedCount,
    };
  }
}
