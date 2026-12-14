import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Notification from '../../../../../database/models/notification.model';

type Params = {
  notificationId: string;
  organizationId: string;
  currentMemberId: string;
};

type Response = {
  id: string;
  readAt: Date;
};

@Injectable()
export class MarkNotificationAsReadUseCase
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

    const { notificationId, organizationId, currentMemberId } = params;

    const notification = await this.notificationModel.findOne({
      where: {
        id: notificationId,
        organizationId,
      },
      transaction,
    });

    if (!notification) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.notifications.notFound',
      );
    }

    // Verify user owns this notification
    if (notification.targetMemberId !== currentMemberId) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'errors.notifications.noAccessToModify',
      );
    }

    // Only update if not already read
    if (!notification.readAt) {
      notification.readAt = new Date();
      await notification.save({ transaction });
    }

    return {
      id: notification.id,
      readAt: notification.readAt,
    };
  }
}
