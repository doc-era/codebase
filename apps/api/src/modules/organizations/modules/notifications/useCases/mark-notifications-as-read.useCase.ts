import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { Op } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Notification from '../../../../../database/models/notification.model';

type Params = {
  notificationIds: string[];
  organizationId: string;
  currentMemberId: string;
};

type Response = {
  updatedCount: number;
};

@Injectable()
export class MarkNotificationsAsReadUseCase
  implements IUseCase<Params, Response>
{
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

    const { notificationIds, organizationId, currentMemberId } = params;

    // Update all notifications that match the criteria and are not already read
    const [updatedCount] = await this.notificationModel.update(
      { readAt: new Date() },
      {
        where: {
          id: { [Op.in]: notificationIds },
          organizationId,
          targetMemberId: currentMemberId,
          readAt: null, // Only update unread notifications
        },
        transaction,
      },
    );

    return {
      updatedCount,
    };
  }
}
