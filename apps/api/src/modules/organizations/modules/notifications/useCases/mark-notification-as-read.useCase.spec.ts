import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { MarkNotificationAsReadUseCase } from './mark-notification-as-read.useCase';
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

describe('MarkNotificationAsReadUseCase', () => {
  let module: TestingModule;
  let markNotificationAsReadUseCase: MarkNotificationAsReadUseCase;
  let sequelize: Sequelize;
  let notificationModel: typeof Notification;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    markNotificationAsReadUseCase = module.get<MarkNotificationAsReadUseCase>(
      MarkNotificationAsReadUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    notificationModel = sequelize.models.Notification as typeof Notification;
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should mark unread notification as read', async () => {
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
          title: 'Test Notification',
          description: 'This is a test notification',
          targetMemberId: member.id,
          readAt: null,
        },
      });

      const params = {
        notificationId: notification.id,
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markNotificationAsReadUseCase.execute(params);

      expect(result).toMatchObject({
        id: notification.id,
        readAt: expect.any(Date),
      });

      // Verify notification was marked as read in database
      const updatedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(updatedNotification?.readAt).toBeDefined();
      expect(updatedNotification?.readAt).toBeInstanceOf(Date);
    });

    it('should mark already read notification (idempotent)', async () => {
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

      const readAt = new Date();
      const notification = await createNotification({
        data: {
          organizationId: organization.id,
          type: NotificationType.SYSTEM_ANNOUNCEMENT,
          title: 'Already Read Notification',
          description: 'This notification is already read',
          targetMemberId: member.id,
          readAt,
        },
      });

      const params = {
        notificationId: notification.id,
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markNotificationAsReadUseCase.execute(params);

      expect(result).toMatchObject({
        id: notification.id,
        readAt: readAt,
      });

      // Verify notification readAt was not changed
      const updatedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(updatedNotification?.readAt).toEqual(readAt);
    });

    it('should mark notification as read with transaction', async () => {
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
          title: 'Test Notification',
          description: 'This is a test notification',
          targetMemberId: member.id,
          readAt: null,
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          notificationId: notification.id,
          organizationId: organization.id,
          currentMemberId: member.id,
        };

        const result = await markNotificationAsReadUseCase.execute(
          params,
          transaction,
        );

        expect(result).toMatchObject({
          id: notification.id,
          readAt: expect.any(Date),
        });

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }

      // Verify notification was marked as read
      const updatedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(updatedNotification?.readAt).toBeDefined();
    });

    it('should mark notification as read with different types', async () => {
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

      for (const type of types) {
        const notification = await createNotification({
          data: {
            organizationId: organization.id,
            type,
            title: `${type} Notification`,
            description: `This is a ${type} notification`,
            targetMemberId: member.id,
            readAt: null,
          },
        });

        const params = {
          notificationId: notification.id,
          organizationId: organization.id,
          currentMemberId: member.id,
        };

        const result = await markNotificationAsReadUseCase.execute(params);

        expect(result.id).toBe(notification.id);
        expect(result.readAt).toBeDefined();
      }
    });

    it('should mark notification as read with different severities', async () => {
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

      for (const severity of severities) {
        const notification = await createNotification({
          data: {
            organizationId: organization.id,
            type: NotificationType.SYSTEM_ANNOUNCEMENT,
            severity,
            title: `${severity} Notification`,
            description: `This is a ${severity} notification`,
            targetMemberId: member.id,
            readAt: null,
          },
        });

        const params = {
          notificationId: notification.id,
          organizationId: organization.id,
          currentMemberId: member.id,
        };

        const result = await markNotificationAsReadUseCase.execute(params);

        expect(result.id).toBe(notification.id);
        expect(result.readAt).toBeDefined();
      }
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when notification not found', async () => {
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
        notificationId: randomUUID(),
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      await expect(
        markNotificationAsReadUseCase.execute(params),
      ).rejects.toThrow('Notificação não encontrada');
    });

    it('should throw error when notification not in organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization1.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const notification = await createNotification({
        data: {
          organizationId: organization1.id,
          type: NotificationType.SYSTEM_ANNOUNCEMENT,
          title: 'Test Notification',
          description: 'This notification belongs to organization1',
          targetMemberId: member.id,
        },
      });

      const params = {
        notificationId: notification.id,
        organizationId: organization2.id, // Different organization
        currentMemberId: member.id,
      };

      await expect(
        markNotificationAsReadUseCase.execute(params),
      ).rejects.toThrow('Notificação não encontrada');
    });

    it('should throw error when user does not own notification', async () => {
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

      const notification = await createNotification({
        data: {
          organizationId: organization.id,
          type: NotificationType.SYSTEM_ANNOUNCEMENT,
          title: 'Test Notification',
          description: 'This notification belongs to member1',
          targetMemberId: member1.id,
        },
      });

      const params = {
        notificationId: notification.id,
        organizationId: organization.id,
        currentMemberId: member2.id, // Different member
      };

      await expect(
        markNotificationAsReadUseCase.execute(params),
      ).rejects.toThrow(
        'Você não tem permissão para modificar esta notificação',
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle concurrent mark as read attempts', async () => {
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
          title: 'Concurrent Notification',
          description: 'This notification is marked as read concurrently',
          targetMemberId: member.id,
          readAt: null,
        },
      });

      const params = {
        notificationId: notification.id,
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      // Mark notification as read concurrently
      const promises = Array.from({ length: 5 }, () =>
        markNotificationAsReadUseCase.execute(params),
      );

      const results = await Promise.all(promises);

      expect(results).toHaveLength(5);
      expect(results.every((r) => r.id === notification.id)).toBe(true);
      expect(results.every((r) => r.readAt)).toBe(true);

      // Verify notification was marked as read
      const updatedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(updatedNotification?.readAt).toBeDefined();
    });

    it('should handle transaction rollback verification', async () => {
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
          title: 'Test Notification',
          description: 'This notification will be rolled back',
          targetMemberId: member.id,
          readAt: null,
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          notificationId: notification.id,
          organizationId: organization.id,
          currentMemberId: member.id,
        };

        const result = await markNotificationAsReadUseCase.execute(
          params,
          transaction,
        );

        expect(result).toMatchObject({
          id: notification.id,
          readAt: expect.any(Date),
        });

        // Rollback transaction
        await transaction.rollback();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }

      // Verify notification was not marked as read due to rollback
      const updatedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(updatedNotification?.readAt).toBeNull();
    });

    it('should handle notification with special characters', async () => {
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

      const notification = await createNotification({
        data: {
          organizationId: organization.id,
          type: NotificationType.SYSTEM_ANNOUNCEMENT,
          title: specialTitle,
          description: specialDescription,
          targetMemberId: member.id,
          readAt: null,
        },
      });

      const params = {
        notificationId: notification.id,
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markNotificationAsReadUseCase.execute(params);

      expect(result.id).toBe(notification.id);
      expect(result.readAt).toBeDefined();
    });

    it('should handle notification with metadata', async () => {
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

      const notification = await createNotification({
        data: {
          organizationId: organization.id,
          type: NotificationType.DOCUMENT_SHARED,
          title: 'Document Shared',
          description: 'A document has been shared',
          metadata,
          targetMemberId: member.id,
          readAt: null,
        },
      });

      const params = {
        notificationId: notification.id,
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markNotificationAsReadUseCase.execute(params);

      expect(result.id).toBe(notification.id);
      expect(result.readAt).toBeDefined();

      // Verify metadata is preserved
      const updatedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(updatedNotification?.metadata).toEqual(metadata);
    });

    it('should handle notification with priority', async () => {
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
          title: 'High Priority Notification',
          description: 'This is a high priority notification',
          priority: 10,
          targetMemberId: member.id,
          readAt: null,
        },
      });

      const params = {
        notificationId: notification.id,
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markNotificationAsReadUseCase.execute(params);

      expect(result.id).toBe(notification.id);
      expect(result.readAt).toBeDefined();

      // Verify priority is preserved
      const updatedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(updatedNotification?.priority).toBe(10);
    });

    it('should handle notification with system flag', async () => {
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
          title: 'System Notification',
          description: 'This is a system notification',
          isSystem: true,
          targetMemberId: member.id,
          readAt: null,
        },
      });

      const params = {
        notificationId: notification.id,
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markNotificationAsReadUseCase.execute(params);

      expect(result.id).toBe(notification.id);
      expect(result.readAt).toBeDefined();

      // Verify system flag is preserved
      const updatedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(updatedNotification?.isSystem).toBe(true);
    });

    it('should handle notification with email flag', async () => {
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
          title: 'Email Notification',
          description: 'This notification should send email',
          shouldSendEmail: true,
          targetMemberId: member.id,
          readAt: null,
        },
      });

      const params = {
        notificationId: notification.id,
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await markNotificationAsReadUseCase.execute(params);

      expect(result.id).toBe(notification.id);
      expect(result.readAt).toBeDefined();

      // Verify email flag is preserved
      const updatedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(updatedNotification?.shouldSendEmail).toBe(true);
    });

    it('should handle notification with sender', async () => {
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

      const notification = await createNotification({
        data: {
          organizationId: organization.id,
          type: NotificationType.DOCUMENT_SHARED,
          title: 'Document Shared',
          description: 'A document has been shared with you',
          targetMemberId: targetMember.id,
          sentByMemberId: senderMember.id,
          readAt: null,
        },
      });

      const params = {
        notificationId: notification.id,
        organizationId: organization.id,
        currentMemberId: targetMember.id,
      };

      const result = await markNotificationAsReadUseCase.execute(params);

      expect(result.id).toBe(notification.id);
      expect(result.readAt).toBeDefined();

      // Verify sender is preserved
      const updatedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(updatedNotification?.sentByMemberId).toBe(senderMember.id);
    });
  });
});
