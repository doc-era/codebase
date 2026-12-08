import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { ListNotificationsUseCase } from './list-notifications.useCase';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { createNotification } from '../../../../../../tests/factories/notification.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { NotificationType } from '../../../../../database/enums/notification-type.enum';
import { NotificationSeverity } from '../../../../../database/enums/notification-severity.enum';
import { randomUUID } from 'node:crypto';

describe('ListNotificationsUseCase', () => {
  let module: TestingModule;
  let listNotificationsUseCase: ListNotificationsUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ListNotificationsUseCase],
    }).compile();

    listNotificationsUseCase = module.get<ListNotificationsUseCase>(
      ListNotificationsUseCase,
    );
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list all notifications (no filters)', async () => {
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

      // Create 5 notifications
      await Promise.all(
        Array.from({ length: 5 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: `Notification ${i + 1}`,
              description: `This is notification ${i + 1}`,
              targetMemberId: member.id,
              priority: i,
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await listNotificationsUseCase.execute(params);

      expect(result.data).toHaveLength(5);
      expect(result.pagination).toMatchObject({
        page: 1,
        limit: 10,
        total: 5,
        totalPages: 1,
      });

      // Verify notifications are ordered by priority DESC, createdAt DESC
      const priorities = result.data.map((n) => n.priority);
      expect(priorities).toEqual([4, 3, 2, 1, 0]);
    });

    it('should list notifications with pagination', async () => {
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

      // Create 25 notifications
      await Promise.all(
        Array.from({ length: 25 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: `Notification ${i + 1}`,
              description: `This is notification ${i + 1}`,
              targetMemberId: member.id,
              priority: i,
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
        page: 2,
        limit: 10,
      };

      const result = await listNotificationsUseCase.execute(params);

      expect(result.data).toHaveLength(10);
      expect(result.pagination).toMatchObject({
        page: 2,
        limit: 10,
        total: 25,
        totalPages: 3,
      });
    });

    it('should filter by read status (isRead=true)', async () => {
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
        isRead: true,
      };

      const result = await listNotificationsUseCase.execute(params);

      expect(result.data).toHaveLength(3);
      expect(result.pagination.total).toBe(3);
      expect(result.data.every((n) => n.readAt !== null)).toBe(true);
    });

    it('should filter by read status (isRead=false)', async () => {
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
        isRead: false,
      };

      const result = await listNotificationsUseCase.execute(params);

      expect(result.data).toHaveLength(2);
      expect(result.pagination.total).toBe(2);
      expect(result.data.every((n) => n.readAt === null)).toBe(true);
    });

    it('should filter by severity', async () => {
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

      // Create notifications with different severities
      await createNotification({
        data: {
          organizationId: organization.id,
          type: NotificationType.SYSTEM_ANNOUNCEMENT,
          severity: NotificationSeverity.INFO,
          title: 'Info Notification',
          description: 'This is an info notification',
          targetMemberId: member.id,
        },
      });

      await createNotification({
        data: {
          organizationId: organization.id,
          type: NotificationType.SYSTEM_ANNOUNCEMENT,
          severity: NotificationSeverity.WARNING,
          title: 'Warning Notification',
          description: 'This is a warning notification',
          targetMemberId: member.id,
        },
      });

      await createNotification({
        data: {
          organizationId: organization.id,
          type: NotificationType.SYSTEM_ANNOUNCEMENT,
          severity: NotificationSeverity.ERROR,
          title: 'Error Notification',
          description: 'This is an error notification',
          targetMemberId: member.id,
        },
      });

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
        severity: NotificationSeverity.WARNING,
      };

      const result = await listNotificationsUseCase.execute(params);

      expect(result.data).toHaveLength(1);
      expect(result.pagination.total).toBe(1);
      expect(result.data[0].severity).toBe(NotificationSeverity.WARNING);
    });

    it('should verify ordering (priority DESC, createdAt DESC)', async () => {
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

      // Create notifications with different priorities and timestamps
      await createNotification({
        data: {
          organizationId: organization.id,
          type: NotificationType.SYSTEM_ANNOUNCEMENT,
          title: 'Low Priority',
          description: 'This has low priority',
          targetMemberId: member.id,
          priority: 1,
        },
      });

      // Wait a bit to ensure different timestamps
      await new Promise((resolve) => setTimeout(resolve, 10));

      await createNotification({
        data: {
          organizationId: organization.id,
          type: NotificationType.SYSTEM_ANNOUNCEMENT,
          title: 'High Priority',
          description: 'This has high priority',
          targetMemberId: member.id,
          priority: 10,
        },
      });

      // Wait a bit to ensure different timestamps
      await new Promise((resolve) => setTimeout(resolve, 10));

      await createNotification({
        data: {
          organizationId: organization.id,
          type: NotificationType.SYSTEM_ANNOUNCEMENT,
          title: 'Medium Priority',
          description: 'This has medium priority',
          targetMemberId: member.id,
          priority: 5,
        },
      });

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await listNotificationsUseCase.execute(params);

      expect(result.data).toHaveLength(3);

      // Should be ordered by priority DESC, then createdAt DESC
      const priorities = result.data.map((n) => n.priority);
      expect(priorities).toEqual([10, 5, 1]);
    });

    it('should return empty list for member with no notifications', async () => {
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

      const result = await listNotificationsUseCase.execute(params);

      expect(result.data).toHaveLength(0);
      expect(result.pagination).toMatchObject({
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 0,
      });
    });

    it('should include sender information when available', async () => {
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

      await createNotification({
        data: {
          organizationId: organization.id,
          type: NotificationType.DOCUMENT_SHARED,
          title: 'Document Shared',
          description: 'A document has been shared with you',
          targetMemberId: targetMember.id,
          sentByMemberId: senderMember.id,
        },
      });

      const params = {
        organizationId: organization.id,
        currentMemberId: targetMember.id,
      };

      const result = await listNotificationsUseCase.execute(params);

      expect(result.data).toHaveLength(1);
      expect(result.data[0].sentByMember).toMatchObject({
        id: senderMember.id,
        user: {
          firstName: 'John',
          lastName: 'Doe',
        },
      });
    });
  });

  describe('Failure Cases', () => {
    it('should return empty list for non-existent member', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        currentMemberId: randomUUID(),
      };

      const result = await listNotificationsUseCase.execute(params);

      expect(result.data).toHaveLength(0);
      expect(result.pagination.total).toBe(0);
    });
  });

  describe('Edge Cases', () => {
    it('should handle large datasets with pagination', async () => {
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

      // Create 100 notifications
      await Promise.all(
        Array.from({ length: 100 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: `Notification ${i + 1}`,
              description: `This is notification ${i + 1}`,
              targetMemberId: member.id,
              priority: i,
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
        page: 1,
        limit: 20,
      };

      const result = await listNotificationsUseCase.execute(params);

      expect(result.data).toHaveLength(20);
      expect(result.pagination).toMatchObject({
        page: 1,
        limit: 20,
        total: 100,
        totalPages: 5,
      });
    });

    it('should handle mixed read/unread notifications', async () => {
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

      // Create mix of read and unread notifications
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
              priority: i,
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
              title: `Unread Notification ${i + 1}`,
              description: `This is unread notification ${i + 1}`,
              targetMemberId: member.id,
              readAt: null,
              priority: i + 10, // Higher priority
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await listNotificationsUseCase.execute(params);

      expect(result.data).toHaveLength(5);
      expect(result.pagination.total).toBe(5);

      // Should be ordered by priority DESC, so unread notifications come first
      const priorities = result.data.map((n) => n.priority);
      expect(priorities).toEqual([11, 10, 2, 1, 0]);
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
        priorities.map((priority, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: `Notification ${i + 1}`,
              description: `This is notification ${i + 1}`,
              targetMemberId: member.id,
              priority,
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await listNotificationsUseCase.execute(params);

      expect(result.data).toHaveLength(5);

      // Should be ordered by priority DESC
      const resultPriorities = result.data.map((n) => n.priority);
      expect(resultPriorities).toEqual([20, 15, 10, 5, 0]);
    });

    it('should handle notifications with different severities', async () => {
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
        severities.map((severity, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              severity,
              title: `${severity} Notification`,
              description: `This is a ${severity} notification`,
              targetMemberId: member.id,
              priority: i,
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await listNotificationsUseCase.execute(params);

      expect(result.data).toHaveLength(4);

      const resultSeverities = result.data.map((n) => n.severity);
      expect(resultSeverities).toEqual([
        NotificationSeverity.ERROR,
        NotificationSeverity.WARNING,
        NotificationSeverity.SUCCESS,
        NotificationSeverity.INFO,
      ]);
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

      await createNotification({
        data: {
          organizationId: organization.id,
          type: NotificationType.SYSTEM_ANNOUNCEMENT,
          title: specialTitle,
          description: specialDescription,
          targetMemberId: member.id,
        },
      });

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await listNotificationsUseCase.execute(params);

      expect(result.data).toHaveLength(1);
      expect(result.data[0].title).toBe(specialTitle);
      expect(result.data[0].description).toBe(specialDescription);
    });

    it('should handle notifications with complex metadata', async () => {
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
        history: Array.from({ length: 5 }, (_, i) => ({
          action: 'modified',
          timestamp: new Date(Date.now() - i * 1000).toISOString(),
          userId: `user-${i}`,
        })),
        settings: {
          notifications: true,
          email: true,
          push: false,
        },
      };

      await createNotification({
        data: {
          organizationId: organization.id,
          type: NotificationType.DOCUMENT_UPDATED,
          title: 'Document Updated',
          description: 'A document has been updated',
          metadata: complexMetadata,
          targetMemberId: member.id,
        },
      });

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await listNotificationsUseCase.execute(params);

      expect(result.data).toHaveLength(1);
      expect(result.data[0].metadata).toEqual(complexMetadata);
    });

    it('should handle notifications with null metadata', async () => {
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

      await createNotification({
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
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await listNotificationsUseCase.execute(params);

      expect(result.data).toHaveLength(1);
      expect(result.data[0].metadata).toBeNull();
    });

    it('should handle notifications with different types', async () => {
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
      ];

      await Promise.all(
        types.map((type, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type,
              title: `${type} Notification`,
              description: `This is a ${type} notification`,
              targetMemberId: member.id,
              priority: i,
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await listNotificationsUseCase.execute(params);

      expect(result.data).toHaveLength(6);

      const resultTypes = result.data.map((n) => n.type);
      expect(resultTypes).toEqual([
        NotificationType.TASK_COMPLETED,
        NotificationType.TASK_ASSIGNED,
        NotificationType.DOCUMENT_SHARED,
        NotificationType.DOCUMENT_DELETED,
        NotificationType.DOCUMENT_UPDATED,
        NotificationType.DOCUMENT_UPLOADED,
      ]);
    });
  });
});
