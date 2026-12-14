import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Notification from '../../../../../database/models/notification.model';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import User from '../../../../../database/models/user.model';
import { NotificationType } from '../../../../../database/enums/notification-type.enum';
import { NotificationSeverity } from '../../../../../database/enums/notification-severity.enum';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';

type Params = {
  notificationId: string;
  organizationId: string;
  currentMemberId: string;
};

type Response = {
  id: string;
  organizationId: string;
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  description: string;
  messageKey?: string | null;
  messageParams?: Record<string, unknown> | null;
  metadata?: Record<string, any> | null;
  readAt?: Date | null;
  shouldSendEmail: boolean;
  sentAt?: Date | null;
  isSystem: boolean;
  targetMemberId: string;
  priority: number;
  createdAt: Date;
  updatedAt: Date;
  sentByMember?: {
    id: string;
    user: {
      firstName: string;
      lastName: string;
    };
  } | null;
};

@Injectable()
export class GetNotificationUseCase implements IUseCase<Params, Response> {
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
      include: [
        {
          model: OrganizationMember,
          as: 'sentByMember',
          attributes: ['id'],
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['firstName', 'lastName'],
            },
          ],
          required: false,
        },
      ],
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
        'errors.notifications.noAccessToView',
      );
    }

    return {
      id: notification.id,
      organizationId: notification.organizationId,
      type: notification.type,
      severity: notification.severity,
      title: notification.title,
      description: notification.description,
      messageKey: notification.messageKey ?? null,
      messageParams: notification.messageParams ?? null,
      metadata: notification.metadata,
      readAt: notification.readAt,
      shouldSendEmail: notification.shouldSendEmail,
      sentAt: notification.sentAt,
      isSystem: notification.isSystem,
      targetMemberId: notification.targetMemberId,
      priority: notification.priority,
      createdAt: notification.createdAt,
      updatedAt: notification.updatedAt,
      sentByMember: notification.sentByMember
        ? {
            id: notification.sentByMember.id,
            user: {
              firstName: notification.sentByMember.user.firstName,
              lastName: notification.sentByMember.user.lastName,
            },
          }
        : null,
    };
  }
}
