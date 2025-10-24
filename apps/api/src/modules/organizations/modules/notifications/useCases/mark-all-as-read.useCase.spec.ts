import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { MarkAllAsReadUseCase } from './mark-all-as-read.useCase';
import { Sequelize } from 'sequelize-typescript';
import Notification from '../../../../../database/models/notification.model';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { createNotification } from '../../../../../../tests/factories/notification.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { NotificationType } from '../../../../../database/enums/notification-type.enum';
import { NotificationSeverity } from '../../../../../database/enums/notification-severity.enum';
import { randomUUID } from 'node:crypto';

describe('MarkAllAsReadUseCase', () => {
  let module: TestingModule;
  let markAllAsReadUseCase: MarkAllAsReadUseCase;
  let sequelize: Sequelize;
  let notificationModel: typeof Notification;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    markAllAsReadUseCase =
      module.get<MarkAllAsReadUseCase>(MarkAllAsReadUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    notificationModel = sequelize.models.Notification as typeof Notification;
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should mark all unread notifications as read', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      // Create 5 unread notifications
      await Promise.all(
        Array.from({ length: 5 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: `Notification ${i + 1}`,
              description: `This is notification ${i + 1}`,
              targetMemberId: member.id,
              readAt: null,
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markAllAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(5);

      // Verify all notifications were marked as read
      const updatedNotifications = await notificationModel.findAll({
        where: {
          organizationId: organization.id,
          targetMemberId: member.id,
        },
      });

      expect(updatedNotifications).toHaveLength(5);
      expect(updatedNotifications.every((n) => n.readAt !== null)).toBe(true);
    });

    it('should mark all when no unread notifications (returns 0)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markAllAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(0);
    });

    it('should mark all when some already read (only unread updated)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      // Create 3 read notifications
      await Promise.all(
        Array.from({ length: 3 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: `Read Notification ${i + 1}`,
              description: `This is read notification ${i + 1}`,
              targetMemberId: member.id,
              readAt: new Date(),
            },
          }),
        ),
      );

      // Create 2 unread notifications
      await Promise.all(
        Array.from({ length: 2 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: `Unread Notification ${i + 1}`,
              description: `This is unread notification ${i + 1}`,
              targetMemberId: member.id,
              readAt: null,
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markAllAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(2); // Only unread notifications were updated

      // Verify all notifications are now read
      const allNotifications = await notificationModel.findAll({
        where: {
          organizationId: organization.id,
          targetMemberId: member.id,
        },
      });

      expect(allNotifications).toHaveLength(5);
      expect(allNotifications.every((n) => n.readAt !== null)).toBe(true);
    });

    it('should mark all with transaction', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      // Create 3 unread notifications
      await Promise.all(
        Array.from({ length: 3 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: `Notification ${i + 1}`,
              description: `This is notification ${i + 1}`,
              targetMemberId: member.id,
              readAt: null,
            },
          }),
        ),
      );

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          currentMemberId: member.id,
        };

        const result = await markAllAsReadUseCase.execute(params, transaction);

        expect(result.updatedCount).toBe(3);

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }

      // Verify notifications were marked as read
      const updatedNotifications = await notificationModel.findAll({
        where: {
          organizationId: organization.id,
          targetMemberId: member.id,
        },
      });

      expect(updatedNotifications.every((n) => n.readAt !== null)).toBe(true);
    });

    it('should mark all notifications with different types', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const types = [
        NotificationType.DOCUMENT_UPLOADED,
        NotificationType.DOCUMENT_UPDATED,
        NotificationType.DOCUMENT_DELETED,
        NotificationType.DOCUMENT_SHARED,
        NotificationType.TASK_ASSIGNED,
        NotificationType.TASK_COMPLETED,
        NotificationType.ORGANIZATION_INVITATION,
        NotificationType.PAYMENT_DUE,
        NotificationType.SUBSCRIPTION_EXPIRING,
        NotificationType.SYSTEM_ANNOUNCEMENT,
      ];

      await Promise.all(
        types.map((type) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type,
              title: `${type} Notification`,
              description: `This is a ${type} notification`,
              targetMemberId: member.id,
              readAt: null,
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markAllAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(10);

      // Verify all notifications were marked as read
      const updatedNotifications = await notificationModel.findAll({
        where: {
          organizationId: organization.id,
          targetMemberId: member.id,
        },
      });

      expect(updatedNotifications).toHaveLength(10);
      expect(updatedNotifications.every((n) => n.readAt !== null)).toBe(true);
    });

    it('should mark all notifications with different severities', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const severities = [
        NotificationSeverity.INFO,
        NotificationSeverity.SUCCESS,
        NotificationSeverity.WARNING,
        NotificationSeverity.ERROR,
      ];

      await Promise.all(
        severities.map((severity) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              severity,
              title: `${severity} Notification`,
              description: `This is a ${severity} notification`,
              targetMemberId: member.id,
              readAt: null,
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markAllAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(4);

      // Verify all notifications were marked as read
      const updatedNotifications = await notificationModel.findAll({
        where: {
          organizationId: organization.id,
          targetMemberId: member.id,
        },
      });

      expect(updatedNotifications).toHaveLength(4);
      expect(updatedNotifications.every((n) => n.readAt !== null)).toBe(true);
    });
  });

  describe('Failure Cases', () => {
    it('should return 0 for non-existent member', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        currentMemberId: randomUUID(),
      };

      const result = await markAllAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(0);
    });
  });

  describe('Edge Cases', () => {
    it('should handle concurrent mark all as read', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      // Create 10 unread notifications
      await Promise.all(
        Array.from({ length: 10 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: `Notification ${i + 1}`,
              description: `This is notification ${i + 1}`,
              targetMemberId: member.id,
              readAt: null,
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      // Mark all as read concurrently
      const promises = Array.from({ length: 3 }, () =>
        markAllAsReadUseCase.execute(params),
      );

      const results = await Promise.all(promises);

      expect(results).toHaveLength(3);
      expect(results.every((r) => r.updatedCount >= 0)).toBe(true);

      // Verify all notifications were marked as read
      const updatedNotifications = await notificationModel.findAll({
        where: {
          organizationId: organization.id,
          targetMemberId: member.id,
        },
      });

      expect(updatedNotifications.every((n) => n.readAt !== null)).toBe(true);
    });

    it('should handle large number of unread notifications', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      // Create 100 unread notifications
      await Promise.all(
        Array.from({ length: 100 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: `Notification ${i + 1}`,
              description: `This is notification ${i + 1}`,
              targetMemberId: member.id,
              readAt: null,
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markAllAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(100);

      // Verify all notifications were marked as read
      const updatedNotifications = await notificationModel.findAll({
        where: {
          organizationId: organization.id,
          targetMemberId: member.id,
        },
      });

      expect(updatedNotifications).toHaveLength(100);
      expect(updatedNotifications.every((n) => n.readAt !== null)).toBe(true);
    });

    it('should handle transaction integrity', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      // Create 5 unread notifications
      await Promise.all(
        Array.from({ length: 5 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: `Notification ${i + 1}`,
              description: `This is notification ${i + 1}`,
              targetMemberId: member.id,
              readAt: null,
            },
          }),
        ),
      );

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          currentMemberId: member.id,
        };

        const result = await markAllAsReadUseCase.execute(params, transaction);

        expect(result.updatedCount).toBe(5);

        // Rollback transaction
        await transaction.rollback();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }

      // Verify notifications were not marked as read due to rollback
      const notifications = await notificationModel.findAll({
        where: {
          organizationId: organization.id,
          targetMemberId: member.id,
        },
      });

      expect(notifications.every((n) => n.readAt === null)).toBe(true);
    });

    it('should handle notifications with special characters', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const specialTitle =
        'Notificação & Especial: @#$%^&*() - Unicode: ção, ñ, émojis 🚀';
      const specialDescription =
        'Descrição com caracteres especiais: ção, ñ, émojis 🚀';

      // Create 3 notifications with special characters
      await Promise.all(
        Array.from({ length: 3 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: `${specialTitle} ${i + 1}`,
              description: `${specialDescription} ${i + 1}`,
              targetMemberId: member.id,
              readAt: null,
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markAllAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(3);

      // Verify all notifications were marked as read
      const updatedNotifications = await notificationModel.findAll({
        where: {
          organizationId: organization.id,
          targetMemberId: member.id,
        },
      });

      expect(updatedNotifications.every((n) => n.readAt !== null)).toBe(true);
    });

    it('should handle notifications with metadata', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const metadata = {
        documentId: 'doc-123',
        action: 'shared',
        timestamp: new Date().toISOString(),
      };

      // Create 3 notifications with metadata
      await Promise.all(
        Array.from({ length: 3 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.DOCUMENT_SHARED,
              title: `Document Shared ${i + 1}`,
              description: `A document has been shared ${i + 1}`,
              metadata,
              targetMemberId: member.id,
              readAt: null,
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markAllAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(3);

      // Verify all notifications were marked as read and metadata is preserved
      const updatedNotifications = await notificationModel.findAll({
        where: {
          organizationId: organization.id,
          targetMemberId: member.id,
        },
      });

      expect(updatedNotifications.every((n) => n.readAt !== null)).toBe(true);
      expect(updatedNotifications.every((n) => n.metadata)).toBe(true);
    });

    it('should handle notifications with different priorities', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const priorities = [0, 5, 10, 15, 20];

      await Promise.all(
        priorities.map((priority) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: `Priority ${priority} Notification`,
              description: `This is a priority ${priority} notification`,
              priority,
              targetMemberId: member.id,
              readAt: null,
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markAllAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(5);

      // Verify all notifications were marked as read and priorities are preserved
      const updatedNotifications = await notificationModel.findAll({
        where: {
          organizationId: organization.id,
          targetMemberId: member.id,
        },
      });

      expect(updatedNotifications.every((n) => n.readAt !== null)).toBe(true);
      expect(updatedNotifications.every((n) => n.priority !== undefined)).toBe(
        true,
      );
    });

    it('should handle notifications with system flag', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      // Create mix of system and non-system notifications
      await Promise.all(
        Array.from({ length: 3 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: `System Notification ${i + 1}`,
              description: `This is a system notification ${i + 1}`,
              isSystem: true,
              targetMemberId: member.id,
              readAt: null,
            },
          }),
        ),
      );

      await Promise.all(
        Array.from({ length: 2 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.DOCUMENT_SHARED,
              title: `User Notification ${i + 1}`,
              description: `This is a user notification ${i + 1}`,
              isSystem: false,
              targetMemberId: member.id,
              readAt: null,
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markAllAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(5);

      // Verify all notifications were marked as read
      const updatedNotifications = await notificationModel.findAll({
        where: {
          organizationId: organization.id,
          targetMemberId: member.id,
        },
      });

      expect(updatedNotifications).toHaveLength(5);
      expect(updatedNotifications.every((n) => n.readAt !== null)).toBe(true);
    });

    it('should handle notifications with email flag', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      // Create mix of email and non-email notifications
      await Promise.all(
        Array.from({ length: 3 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: `Email Notification ${i + 1}`,
              description: `This notification should send email ${i + 1}`,
              shouldSendEmail: true,
              targetMemberId: member.id,
              readAt: null,
            },
          }),
        ),
      );

      await Promise.all(
        Array.from({ length: 2 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: `No Email Notification ${i + 1}`,
              description: `This notification should not send email ${i + 1}`,
              shouldSendEmail: false,
              targetMemberId: member.id,
              readAt: null,
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markAllAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(5);

      // Verify all notifications were marked as read
      const updatedNotifications = await notificationModel.findAll({
        where: {
          organizationId: organization.id,
          targetMemberId: member.id,
        },
      });

      expect(updatedNotifications).toHaveLength(5);
      expect(updatedNotifications.every((n) => n.readAt !== null)).toBe(true);
    });

    it('should handle notifications with sender', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const senderUser = await createUser({
        data: { email: generateUniqueEmail('sender') },
      });

      const targetUser = await createUser({
        data: { email: generateUniqueEmail('target') },
      });

      const senderMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: senderUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const targetMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: targetUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      // Create notifications with sender
      await Promise.all(
        Array.from({ length: 3 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.DOCUMENT_SHARED,
              title: `Document Shared ${i + 1}`,
              description: `A document has been shared with you ${i + 1}`,
              targetMemberId: targetMember.id,
              sentByMemberId: senderMember.id,
              readAt: null,
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        currentMemberId: targetMember.id,
      };

      const result = await markAllAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(3);

      // Verify all notifications were marked as read and sender is preserved
      const updatedNotifications = await notificationModel.findAll({
        where: {
          organizationId: organization.id,
          targetMemberId: targetMember.id,
        },
      });

      expect(updatedNotifications.every((n) => n.readAt !== null)).toBe(true);
      expect(
        updatedNotifications.every((n) => n.sentByMemberId === senderMember.id),
      ).toBe(true);
    });
  });
});
