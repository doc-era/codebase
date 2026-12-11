import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Notification from '../../../../../database/models/notification.model';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import User from '../../../../../database/models/user.model';
import { NotificationType } from '../../../../../database/enums/notification-type.enum';
import { NotificationSeverity } from '../../../../../database/enums/notification-severity.enum';
import { Sequelize } from 'sequelize-typescript';

type Params = {
  organizationId: string;
  currentMemberId: string;
  page?: number;
  limit?: number;
  isRead?: boolean;
  severity?: NotificationSeverity;
};

type NotificationData = {
  id: string;
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  description: string;
  messageKey?: string | null;
  messageParams?: Record<string, unknown> | null;
  metadata?: Record<string, any> | null;
  readAt?: Date | null;
  priority: number;
  createdAt: Date;
  sentByMember?: {
    id: string;
    user: {
      firstName: string;
      lastName: string;
    };
  } | null;
};

type Response = {
  data: NotificationData[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

@Injectable()
export class ListNotificationsUseCase implements IUseCase<Params, Response> {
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

    const {
      organizationId,
      currentMemberId,
      page = 1,
      limit = 10,
      isRead,
      severity,
    } = params;

    // Build where clause
    const where: any = {
      organizationId,
      targetMemberId: currentMemberId,
    };

    // Filter by read status
    if (isRead !== undefined) {
      where.readAt = isRead ? { [Op.ne]: null } : null;
    }

    // Filter by severity
    if (severity) {
      where.severity = severity;
    }

    // Calculate offset
    const offset = (page - 1) * limit;

    // Query with pagination
    const { rows, count } = await this.notificationModel.findAndCountAll({
      where,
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
      order: [
        ['priority', 'DESC'],
        ['createdAt', 'DESC'],
      ],
      limit,
      offset,
      transaction,
    });

    // Calculate total pages
    const totalPages = Math.ceil(count / limit);

    return {
      data: rows.map((notification) => ({
        id: notification.id,
        type: notification.type,
        severity: notification.severity,
        title: notification.title,
        description: notification.description,
        messageKey: notification.messageKey ?? null,
        messageParams: notification.messageParams ?? null,
        metadata: notification.metadata,
        readAt: notification.readAt,
        priority: notification.priority,
        createdAt: notification.createdAt,
        sentByMember: notification.sentByMember
          ? {
              id: notification.sentByMember.id,
              user: {
                firstName: notification.sentByMember.user.firstName,
                lastName: notification.sentByMember.user.lastName,
              },
            }
          : null,
      })),
      pagination: {
        page,
        limit,
        total: count,
        totalPages,
      },
    };
  }
}
