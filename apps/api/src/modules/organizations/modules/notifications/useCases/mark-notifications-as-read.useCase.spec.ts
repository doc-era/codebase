import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { MarkNotificationsAsReadUseCase } from './mark-notifications-as-read.useCase';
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

describe('MarkNotificationsAsReadUseCase', () => {
  let module: TestingModule;
  let markNotificationsAsReadUseCase: MarkNotificationsAsReadUseCase;
  let sequelize: Sequelize;
  let notificationModel: typeof Notification;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    markNotificationsAsReadUseCase = module.get<MarkNotificationsAsReadUseCase>(
      MarkNotificationsAsReadUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    notificationModel = sequelize.models.Notification as typeof Notification;
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should mark multiple unread notifications as read', async () => {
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
      const notifications = await Promise.all(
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
        notificationIds: notifications.map((n) => n.id),
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markNotificationsAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(5);

      // Verify all notifications were marked as read
      const updatedNotifications = await notificationModel.findAll({
        where: {
          id: notifications.map((n) => n.id),
        },
      });

      expect(updatedNotifications).toHaveLength(5);
      expect(updatedNotifications.every((n) => n.readAt !== null)).toBe(true);
    });

    it('should mark mix of read/unread notifications (only unread updated)', async () => {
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
      const readNotifications = await Promise.all(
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
      const unreadNotifications = await Promise.all(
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

      const allNotificationIds = [
        ...readNotifications.map((n) => n.id),
        ...unreadNotifications.map((n) => n.id),
      ];

      const params = {
        notificationIds: allNotificationIds,
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markNotificationsAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(2); // Only unread notifications were updated

      // Verify only unread notifications were marked as read
      const updatedNotifications = await notificationModel.findAll({
        where: {
          id: allNotificationIds,
        },
      });

      const readCount = updatedNotifications.filter(
        (n) => n.readAt !== null,
      ).length;
      const unreadCount = updatedNotifications.filter(
        (n) => n.readAt === null,
      ).length;

      expect(readCount).toBe(5); // All should be read now
      expect(unreadCount).toBe(0);
    });

    it('should mark empty array (no updates)', async () => {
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
        notificationIds: [],
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markNotificationsAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(0);
    });

    it('should mark single notification', async () => {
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

      const notification = await createNotification({
        data: {
          organizationId: organization.id,
          type: NotificationType.SYSTEM_ANNOUNCEMENT,
          title: 'Single Notification',
          description: 'This is a single notification',
          targetMemberId: member.id,
          readAt: null,
        },
      });

      const params = {
        notificationIds: [notification.id],
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markNotificationsAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(1);

      // Verify notification was marked as read
      const updatedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(updatedNotification?.readAt).toBeDefined();
    });

    it('should mark notifications with transaction', async () => {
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

      const notifications = await Promise.all(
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
          notificationIds: notifications.map((n) => n.id),
          organizationId: organization.id,
          currentMemberId: member.id,
        };

        const result = await markNotificationsAsReadUseCase.execute(
          params,
          transaction,
        );

        expect(result.updatedCount).toBe(3);

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }

      // Verify notifications were marked as read
      const updatedNotifications = await notificationModel.findAll({
        where: {
          id: notifications.map((n) => n.id),
        },
      });

      expect(updatedNotifications.every((n) => n.readAt !== null)).toBe(true);
    });

    it('should mark notifications with different types', async () => {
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
      ];

      const notifications = await Promise.all(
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
        notificationIds: notifications.map((n) => n.id),
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markNotificationsAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(5);

      // Verify all notifications were marked as read
      const updatedNotifications = await notificationModel.findAll({
        where: {
          id: notifications.map((n) => n.id),
        },
      });

      expect(updatedNotifications.every((n) => n.readAt !== null)).toBe(true);
    });

    it('should mark notifications with different severities', async () => {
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

      const notifications = await Promise.all(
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
        notificationIds: notifications.map((n) => n.id),
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markNotificationsAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(4);

      // Verify all notifications were marked as read
      const updatedNotifications = await notificationModel.findAll({
        where: {
          id: notifications.map((n) => n.id),
        },
      });

      expect(updatedNotifications.every((n) => n.readAt !== null)).toBe(true);
    });
  });

  describe('Failure Cases', () => {
    it('should silently ignore invalid notification IDs', async () => {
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
        notificationIds: [randomUUID(), randomUUID(), randomUUID()],
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markNotificationsAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(0);
    });

    it('should silently ignore notifications from different organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member1 = await createOrganizationMember({
        data: {
          organizationId: organization1.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const member2 = await createOrganizationMember({
        data: {
          organizationId: organization2.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const notification1 = await createNotification({
        data: {
          organizationId: organization1.id,
          type: NotificationType.SYSTEM_ANNOUNCEMENT,
          title: 'Notification 1',
          description: 'This belongs to organization1',
          targetMemberId: member1.id,
          readAt: null,
        },
      });

      const notification2 = await createNotification({
        data: {
          organizationId: organization2.id,
          type: NotificationType.SYSTEM_ANNOUNCEMENT,
          title: 'Notification 2',
          description: 'This belongs to organization2',
          targetMemberId: member2.id,
          readAt: null,
        },
      });

      const params = {
        notificationIds: [notification1.id, notification2.id],
        organizationId: organization1.id, // Only organization1
        currentMemberId: member1.id,
      };

      const result = await markNotificationsAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(1); // Only notification1 was updated

      // Verify only notification1 was marked as read
      const updatedNotification1 = await notificationModel.findByPk(
        notification1.id,
      );
      const updatedNotification2 = await notificationModel.findByPk(
        notification2.id,
      );

      expect(updatedNotification1?.readAt).toBeDefined();
      expect(updatedNotification2?.readAt).toBeNull();
    });

    it('should silently ignore notifications owned by different member', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user1 = await createUser({
        data: { email: generateUniqueEmail('user1') },
      });

      const user2 = await createUser({
        data: { email: generateUniqueEmail('user2') },
      });

      const member1 = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user1.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const member2 = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user2.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const notification1 = await createNotification({
        data: {
          organizationId: organization.id,
          type: NotificationType.SYSTEM_ANNOUNCEMENT,
          title: 'Notification 1',
          description: 'This belongs to member1',
          targetMemberId: member1.id,
          readAt: null,
        },
      });

      const notification2 = await createNotification({
        data: {
          organizationId: organization.id,
          type: NotificationType.SYSTEM_ANNOUNCEMENT,
          title: 'Notification 2',
          description: 'This belongs to member2',
          targetMemberId: member2.id,
          readAt: null,
        },
      });

      const params = {
        notificationIds: [notification1.id, notification2.id],
        organizationId: organization.id,
        currentMemberId: member1.id, // Only member1
      };

      const result = await markNotificationsAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(1); // Only notification1 was updated

      // Verify only notification1 was marked as read
      const updatedNotification1 = await notificationModel.findByPk(
        notification1.id,
      );
      const updatedNotification2 = await notificationModel.findByPk(
        notification2.id,
      );

      expect(updatedNotification1?.readAt).toBeDefined();
      expect(updatedNotification2?.readAt).toBeNull();
    });
  });

  describe('Edge Cases', () => {
    it('should handle concurrent bulk mark as read', async () => {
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

      const notifications = await Promise.all(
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
        notificationIds: notifications.map((n) => n.id),
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      // Mark notifications as read concurrently
      const promises = Array.from({ length: 3 }, () =>
        markNotificationsAsReadUseCase.execute(params),
      );

      const results = await Promise.all(promises);

      expect(results).toHaveLength(3);
      expect(results.every((r) => r.updatedCount >= 0)).toBe(true);

      // Verify all notifications were marked as read
      const updatedNotifications = await notificationModel.findAll({
        where: {
          id: notifications.map((n) => n.id),
        },
      });

      expect(updatedNotifications.every((n) => n.readAt !== null)).toBe(true);
    });

    it('should handle duplicate notification IDs in input', async () => {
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

      const notification = await createNotification({
        data: {
          organizationId: organization.id,
          type: NotificationType.SYSTEM_ANNOUNCEMENT,
          title: 'Duplicate Test Notification',
          description: 'This notification will be duplicated in the input',
          targetMemberId: member.id,
          readAt: null,
        },
      });

      const params = {
        notificationIds: [notification.id, notification.id, notification.id], // Duplicate IDs
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markNotificationsAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(1); // Only one notification was updated

      // Verify notification was marked as read
      const updatedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(updatedNotification?.readAt).toBeDefined();
    });

    it('should handle large batch of notification IDs', async () => {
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

      // Create 50 notifications
      const notifications = await Promise.all(
        Array.from({ length: 50 }, (_, i) =>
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
        notificationIds: notifications.map((n) => n.id),
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markNotificationsAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(50);

      // Verify all notifications were marked as read
      const updatedNotifications = await notificationModel.findAll({
        where: {
          id: notifications.map((n) => n.id),
        },
      });

      expect(updatedNotifications.every((n) => n.readAt !== null)).toBe(true);
    });

    it('should handle mix of owned and not-owned notifications (only owned updated)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user1 = await createUser({
        data: { email: generateUniqueEmail('user1') },
      });

      const user2 = await createUser({
        data: { email: generateUniqueEmail('user2') },
      });

      const member1 = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user1.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const member2 = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user2.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      // Create notifications for both members
      const member1Notifications = await Promise.all(
        Array.from({ length: 3 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: `Member1 Notification ${i + 1}`,
              description: `This belongs to member1`,
              targetMemberId: member1.id,
              readAt: null,
            },
          }),
        ),
      );

      const member2Notifications = await Promise.all(
        Array.from({ length: 2 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: `Member2 Notification ${i + 1}`,
              description: `This belongs to member2`,
              targetMemberId: member2.id,
              readAt: null,
            },
          }),
        ),
      );

      const allNotificationIds = [
        ...member1Notifications.map((n) => n.id),
        ...member2Notifications.map((n) => n.id),
      ];

      const params = {
        notificationIds: allNotificationIds,
        organizationId: organization.id,
        currentMemberId: member1.id, // Only member1
      };

      const result = await markNotificationsAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(3); // Only member1's notifications were updated

      // Verify only member1's notifications were marked as read
      const member1Updated = await notificationModel.findAll({
        where: {
          id: member1Notifications.map((n) => n.id),
        },
      });

      const member2Updated = await notificationModel.findAll({
        where: {
          id: member2Notifications.map((n) => n.id),
        },
      });

      expect(member1Updated.every((n) => n.readAt !== null)).toBe(true);
      expect(member2Updated.every((n) => n.readAt === null)).toBe(true);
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

      const notifications = await Promise.all(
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
        notificationIds: notifications.map((n) => n.id),
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markNotificationsAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(3);

      // Verify all notifications were marked as read
      const updatedNotifications = await notificationModel.findAll({
        where: {
          id: notifications.map((n) => n.id),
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

      const notifications = await Promise.all(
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
        notificationIds: notifications.map((n) => n.id),
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markNotificationsAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(3);

      // Verify all notifications were marked as read and metadata is preserved
      const updatedNotifications = await notificationModel.findAll({
        where: {
          id: notifications.map((n) => n.id),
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

      const notifications = await Promise.all(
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
        notificationIds: notifications.map((n) => n.id),
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markNotificationsAsReadUseCase.execute(params);

      expect(result.updatedCount).toBe(5);

      // Verify all notifications were marked as read and priorities are preserved
      const updatedNotifications = await notificationModel.findAll({
        where: {
          id: notifications.map((n) => n.id),
        },
      });

      expect(updatedNotifications.every((n) => n.readAt !== null)).toBe(true);
      expect(updatedNotifications.every((n) => n.priority !== undefined)).toBe(
        true,
      );
    });
  });
});
