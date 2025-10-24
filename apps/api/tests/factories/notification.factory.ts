import Notification from '../../src/database/models/notification.model';
import { Transaction } from 'sequelize';
import { NotificationType } from '../../src/database/enums/notification-type.enum';
import { NotificationSeverity } from '../../src/database/enums/notification-severity.enum';

type CreateNotificationParams = {
  data: {
    organizationId: string;
    type: NotificationType;
    severity?: NotificationSeverity;
    title: string;
    description: string;
    metadata?: Record<string, any> | null;
    shouldSendEmail?: boolean;
    priority?: number;
    targetMemberId: string;
    sentByMemberId?: string | null;
    isSystem?: boolean;
    readAt?: Date | null;
  };
  transaction?: Transaction;
};

export async function createNotification(params: CreateNotificationParams) {
  return Notification.create(
    {
      organizationId: params.data.organizationId,
      type: params.data.type,
      severity: params.data.severity || NotificationSeverity.INFO,
      title: params.data.title,
      description: params.data.description,
      metadata: params.data.metadata || null,
      shouldSendEmail: params.data.shouldSendEmail || false,
      priority: params.data.priority || 0,
      targetMemberId: params.data.targetMemberId,
      sentByMemberId: params.data.sentByMemberId || null,
      isSystem: params.data.isSystem || false,
      readAt: params.data.readAt || null,
    },
    { transaction: params.transaction },
  );
}
