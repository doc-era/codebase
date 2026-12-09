import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Notification from '../../../../../database/models/notification.model';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import { NotificationType } from '../../../../../database/enums/notification-type.enum';
import { NotificationSeverity } from '../../../../../database/enums/notification-severity.enum';

type Params = {
  organizationId: string;
  type: NotificationType;
  severity?: NotificationSeverity;
  title: string;
  description: string;
  metadata?: Record<string, any>;
  shouldSendEmail?: boolean;
  priority?: number;
  targetMemberId: string;
  sentByMemberId?: string;
  isSystem?: boolean;
  /** Event identity; a second call with the same key creates nothing. */
  dedupKey?: string;
};

type Response = {
  id: string;
  organizationId: string;
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  description: string;
  metadata?: Record<string, any> | null;
  readAt?: Date | null;
  shouldSendEmail: boolean;
  sentAt?: Date | null;
  sentByMemberId?: string | null;
  isSystem: boolean;
  targetMemberId: string;
  priority: number;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class CreateNotificationUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Notification)
    private readonly notificationModel: typeof Notification,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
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
      type,
      severity = NotificationSeverity.INFO,
      title,
      description,
      metadata,
      shouldSendEmail = false,
      priority = 0,
      targetMemberId,
      sentByMemberId,
      isSystem = false,
      dedupKey,
    } = params;

    // Verify target member exists and belongs to organization
    const targetMember = await this.memberModel.findOne({
      where: {
        id: targetMemberId,
        organizationId,
      },
      transaction,
    });

    if (!targetMember) {
      throw new NotFoundException(
        'Membro destinatário não encontrado na organização',
      );
    }

    // If sentByMemberId is provided, verify it exists and belongs to organization
    if (sentByMemberId) {
      const sentByMember = await this.memberModel.findOne({
        where: {
          id: sentByMemberId,
          organizationId,
        },
        transaction,
      });

      if (!sentByMember) {
        throw new BadRequestException(
          'Membro remetente não encontrado na organização',
        );
      }
    }

    const values = {
      organizationId,
      type,
      severity,
      title,
      description,
      metadata: metadata || null,
      shouldSendEmail,
      priority,
      targetMemberId,
      sentByMemberId: sentByMemberId || null,
      isSystem,
      dedupKey: dedupKey ?? null,
    };

    let notification: Notification;
    if (dedupKey) {
      // ON CONFLICT DO NOTHING: a redelivered event finds the first row
      await this.notificationModel.bulkCreate([values], {
        ignoreDuplicates: true,
        transaction,
      });
      notification = (await this.notificationModel.findOne({
        where: { dedupKey },
        transaction,
      }))!;
    } else {
      notification = await this.notificationModel.create(values, {
        transaction,
      });
    }

    return {
      id: notification.id,
      organizationId: notification.organizationId,
      type: notification.type,
      severity: notification.severity,
      title: notification.title,
      description: notification.description,
      metadata: notification.metadata,
      readAt: notification.readAt,
      shouldSendEmail: notification.shouldSendEmail,
      sentAt: notification.sentAt,
      sentByMemberId: notification.sentByMemberId,
      isSystem: notification.isSystem,
      targetMemberId: notification.targetMemberId,
      priority: notification.priority,
      createdAt: notification.createdAt,
      updatedAt: notification.updatedAt,
    };
  }
}
