import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { GetNotificationUseCase } from './get-notification.useCase';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { createNotification } from '../../../../../../tests/factories/notification.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { NotificationType } from '../../../../../database/enums/notification-type.enum';
import { NotificationSeverity } from '../../../../../database/enums/notification-severity.enum';
import { randomUUID } from 'node:crypto';

describe('GetNotificationUseCase', () => {
  let module: TestingModule;
  let getNotificationUseCase: GetNotificationUseCase;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    getNotificationUseCase = module.get<GetNotificationUseCase>(
      GetNotificationUseCase,
    );
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should get notification without sender (system notification)', async () => {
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
          severity: NotificationSeverity.INFO,
          title: 'System Announcement',
          description: 'This is a system announcement',
          targetMemberId: member.id,
          isSystem: true,
        },
      });

      const params = {
        notificationId: notification.id,
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await getNotificationUseCase.execute(params);

      expect(result).toMatchObject({
        id: notification.id,
        organizationId: organization.id,
        type: NotificationType.SYSTEM_ANNOUNCEMENT,
        severity: NotificationSeverity.INFO,
        title: 'System Announcement',
        description: 'This is a system announcement',
        targetMemberId: member.id,
        isSystem: true,
        sentByMember: null,
      });

      expect(result.id).toBeDefined();
      expect(result.createdAt).toBeDefined();
      expect(result.updatedAt).toBeDefined();
    });

    it('should get notification with sender (member-to-member)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const senderUser = await createUser({
        data: {
          email: generateUniqueEmail('sender'),
          firstName: 'John',
          lastName: 'Doe',
        },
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
          severity: NotificationSeverity.SUCCESS,
          title: 'Document Shared',
          description: 'A document has been shared with you',
          targetMemberId: targetMember.id,
          sentByMemberId: senderMember.id,
          isSystem: false,
        },
      });

      const params = {
        notificationId: notification.id,
        organizationId: organization.id,
        currentMemberId: targetMember.id,
      };

      const result = await getNotificationUseCase.execute(params);

      expect(result).toMatchObject({
        id: notification.id,
        organizationId: organization.id,
        type: NotificationType.DOCUMENT_SHARED,
        severity: NotificationSeverity.SUCCESS,
        title: 'Document Shared',
        description: 'A document has been shared with you',
        targetMemberId: targetMember.id,
        isSystem: false,
        sentByMember: {
          id: senderMember.id,
          user: {
            firstName: 'John',
            lastName: 'Doe',
          },
        },
      });
    });

    it('should get read notification', async () => {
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
          title: 'Read Notification',
          description: 'This notification has been read',
          targetMemberId: member.id,
          readAt,
        },
      });

      const params = {
        notificationId: notification.id,
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await getNotificationUseCase.execute(params);

      expect(result.readAt).toEqual(readAt);
    });

    it('should get unread notification', async () => {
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
          title: 'Unread Notification',
          description: 'This notification has not been read',
          targetMemberId: member.id,
          readAt: null,
        },
      });

      const params = {
        notificationId: notification.id,
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await getNotificationUseCase.execute(params);

      expect(result.readAt).toBeNull();
    });

    it('should get notification with metadata', async () => {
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
        },
      });

      const params = {
        notificationId: notification.id,
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await getNotificationUseCase.execute(params);

      expect(result.metadata).toEqual(metadata);
    });

    it('should get notification with priority', async () => {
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
        },
      });

      const params = {
        notificationId: notification.id,
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await getNotificationUseCase.execute(params);

      expect(result.priority).toBe(10);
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

      await expect(getNotificationUseCase.execute(params)).rejects.toThrow(
        'Notificação não encontrada',
      );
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

      await expect(getNotificationUseCase.execute(params)).rejects.toThrow(
        'Notificação não encontrada',
      );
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

      await expect(getNotificationUseCase.execute(params)).rejects.toThrow(
        'Você não tem permissão para acessar esta notificação',
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle concurrent access to same notification', async () => {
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
          description: 'This notification is accessed concurrently',
          targetMemberId: member.id,
        },
      });

      const params = {
        notificationId: notification.id,
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      // Access notification concurrently
      const promises = Array.from({ length: 5 }, () =>
        getNotificationUseCase.execute(params),
      );

      const results = await Promise.all(promises);

      expect(results).toHaveLength(5);
      expect(results.every((r) => r.id === notification.id)).toBe(true);
      expect(results.every((r) => r.title === 'Concurrent Notification')).toBe(
        true,
      );
    });

    it('should handle notification with complex metadata', async () => {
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

      const complexMetadata = {
        documentId: 'doc-123',
        version: '1.0.0',
        author: {
          id: 'user-123',
          name: 'John Doe',
          email: 'john@example.com',
        },
        permissions: ['read', 'write', 'share'],
        tags: ['important', 'urgent', 'review'],
        history: Array.from({ length: 10 }, (_, i) => ({
          action: 'modified',
          timestamp: new Date(Date.now() - i * 1000).toISOString(),
          userId: `user-${i}`,
        })),
        settings: {
          notifications: true,
          email: true,
          push: false,
        },
        nested: {
          level1: {
            level2: {
              level3: {
                value: 'deep nested value',
                array: [1, 2, 3, { nested: 'object' }],
              },
            },
          },
        },
      };

      const notification = await createNotification({
        data: {
          organizationId: organization.id,
          type: NotificationType.DOCUMENT_UPDATED,
          title: 'Document Updated',
          description: 'A document has been updated with complex metadata',
          metadata: complexMetadata,
          targetMemberId: member.id,
        },
      });

      const params = {
        notificationId: notification.id,
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await getNotificationUseCase.execute(params);

      expect(result.metadata).toEqual(complexMetadata);
    });

    it('should handle notification with null metadata', async () => {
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
          title: 'Simple Notification',
          description: 'This notification has no metadata',
          metadata: null,
          targetMemberId: member.id,
        },
      });

      const params = {
        notificationId: notification.id,
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await getNotificationUseCase.execute(params);

      expect(result.metadata).toBeNull();
    });

    it('should handle notification with special characters in title and description', async () => {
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
        },
      });

      const params = {
        notificationId: notification.id,
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await getNotificationUseCase.execute(params);

      expect(result.title).toBe(specialTitle);
      expect(result.description).toBe(specialDescription);
    });

    it('should handle notification with different severities', async () => {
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
          },
        });

        const params = {
          notificationId: notification.id,
          organizationId: organization.id,
          currentMemberId: member.id,
        };

        const result = await getNotificationUseCase.execute(params);

        expect(result.severity).toBe(severity);
      }
    });

    it('should handle notification with different types', async () => {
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
        NotificationType.DOCUMENT_DATE_REMINDER,
        NotificationType.DOCUMENT_DATES_SUGGESTED,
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
          },
        });

        const params = {
          notificationId: notification.id,
          organizationId: organization.id,
          currentMemberId: member.id,
        };

        const result = await getNotificationUseCase.execute(params);

        expect(result.type).toBe(type);
      }
    });
  });
});
