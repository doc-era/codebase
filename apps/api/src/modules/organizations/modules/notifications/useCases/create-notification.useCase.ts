import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import type { MessageKey, Messages } from '@doc-era/i18n';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Notification from '../../../../../database/models/notification.model';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import { NotificationType } from '../../../../../database/enums/notification-type.enum';
import { NotificationSeverity } from '../../../../../database/enums/notification-severity.enum';

type NotificationCatalog = Messages['notifications'];

type HasTitleDescription = { title: string; description: string };

/**
 * Catalog prefix of a notification, valid only when it has both `.title` and
 * `.description`: `notifications.<name>` or one group deeper
 * (`notifications.<group>.<name>`, e.g. `notifications.portal.taskCompleted`).
 */
export type NotificationMessageKey = {
  [K in keyof NotificationCatalog &
    string]: NotificationCatalog[K] extends HasTitleDescription
    ? `notifications.${K}`
    : {
        [N in keyof NotificationCatalog[K] &
          string]: NotificationCatalog[K][N] extends HasTitleDescription
          ? `notifications.${K}.${N}`
          : never;
      }[keyof NotificationCatalog[K] & string];
}[keyof NotificationCatalog & string];

type Params = {
  organizationId: string;
  type: NotificationType;
  severity?: NotificationSeverity;
  /** Required unless `messageKey` is given (then computed per recipient). */
  title?: string;
  description?: string;
  /** Catalog prefix (`notifications.<name>`); `.title`/`.description` are rendered in the recipient's language. */
  messageKey?: NotificationMessageKey;
  messageParams?: Record<string, unknown>;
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
  messageKey?: string | null;
  messageParams?: Record<string, unknown> | null;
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
    private readonly i18n: I18nService,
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
      messageKey,
      messageParams,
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
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.notifications.recipientNotFound',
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
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.notifications.senderNotFound',
        );
      }
    }

    let { title, description } = params;
    if (messageKey) {
      const locale = await this.i18n.localeForUser(
        targetMember.userId,
        transaction,
      );
      title = this.i18n.t(
        locale,
        `${messageKey}.title` as MessageKey,
        messageParams,
      );
      description = this.i18n.t(
        locale,
        `${messageKey}.description` as MessageKey,
        messageParams,
      );
    }
    if (title === undefined || description === undefined) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.notifications.titleDescriptionRequired',
      );
    }

    const values = {
      organizationId,
      type,
      severity,
      title,
      description,
      messageKey: messageKey ?? null,
      messageParams: messageParams ?? null,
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
      messageKey: notification.messageKey ?? null,
      messageParams: notification.messageParams ?? null,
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
