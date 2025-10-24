import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { GetUnreadCountUseCase } from './get-unread-count.useCase';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { createNotification } from '../../../../../../tests/factories/notification.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { NotificationType } from '../../../../../database/enums/notification-type.enum';
import { NotificationSeverity } from '../../../../../database/enums/notification-severity.enum';
import { randomUUID } from 'node:crypto';

describe('GetUnreadCountUseCase', () => {
  let module: TestingModule;
  let getUnreadCountUseCase: GetUnreadCountUseCase;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    getUnreadCountUseCase = module.get<GetUnreadCountUseCase>(
      GetUnreadCountUseCase,
    );
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should get count with unread notifications', async () => {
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

      const result = await getUnreadCountUseCase.execute(params);

      expect(result.count).toBe(5);
    });

    it('should get count with no unread notifications (returns 0)', async () => {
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

      const result = await getUnreadCountUseCase.execute(params);

      expect(result.count).toBe(0);
    });

    it('should get count with mix of read/unread', async () => {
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

      const result = await getUnreadCountUseCase.execute(params);

      expect(result.count).toBe(2);
    });

    it('should get count with different notification types', async () => {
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

      const result = await getUnreadCountUseCase.execute(params);

      expect(result.count).toBe(10);
    });

    it('should get count with different severities', async () => {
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

      const result = await getUnreadCountUseCase.execute(params);

      expect(result.count).toBe(4);
    });

    it('should get count with different priorities', async () => {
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

      const result = await getUnreadCountUseCase.execute(params);

      expect(result.count).toBe(5);
    });

    it('should get count with system notifications', async () => {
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

      // Create system notifications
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

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await getUnreadCountUseCase.execute(params);

      expect(result.count).toBe(3);
    });

    it('should get count with email notifications', async () => {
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

      // Create email notifications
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

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await getUnreadCountUseCase.execute(params);

      expect(result.count).toBe(3);
    });

    it('should get count with notifications from different senders', async () => {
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

      const result = await getUnreadCountUseCase.execute(params);

      expect(result.count).toBe(3);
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

      const result = await getUnreadCountUseCase.execute(params);

      expect(result.count).toBe(0);
    });
  });

  describe('Edge Cases', () => {
    it('should handle concurrent count requests', async () => {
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

      // Get count concurrently
      const promises = Array.from({ length: 5 }, () =>
        getUnreadCountUseCase.execute(params),
      );

      const results = await Promise.all(promises);

      expect(results).toHaveLength(5);
      expect(results.every((r) => r.count === 5)).toBe(true);
    });

    it('should handle count after marking notifications as read', async () => {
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
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      // Get initial count
      const initialResult = await getUnreadCountUseCase.execute(params);
      expect(initialResult.count).toBe(5);

      // Mark some notifications as read
      await Promise.all(
        notifications
          .slice(0, 3)
          .map((notification) => notification.update({ readAt: new Date() })),
      );

      // Get count after marking some as read
      const afterResult = await getUnreadCountUseCase.execute(params);
      expect(afterResult.count).toBe(2);

      // Mark remaining notifications as read
      await Promise.all(
        notifications
          .slice(3)
          .map((notification) => notification.update({ readAt: new Date() })),
      );

      // Get final count
      const finalResult = await getUnreadCountUseCase.execute(params);
      expect(finalResult.count).toBe(0);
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

      const result = await getUnreadCountUseCase.execute(params);

      expect(result.count).toBe(3);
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

      const result = await getUnreadCountUseCase.execute(params);

      expect(result.count).toBe(3);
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

      // Create 3 notifications with null metadata
      await Promise.all(
        Array.from({ length: 3 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: `Simple Notification ${i + 1}`,
              description: `This notification has no metadata ${i + 1}`,
              metadata: null,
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

      const result = await getUnreadCountUseCase.execute(params);

      expect(result.count).toBe(3);
    });

    it('should handle notifications with undefined metadata', async () => {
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

      // Create 3 notifications with undefined metadata
      await Promise.all(
        Array.from({ length: 3 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: `Simple Notification ${i + 1}`,
              description: `This notification has no metadata ${i + 1}`,
              targetMemberId: member.id,
              readAt: null,
              // metadata is undefined
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        currentMemberId: member.id,
      };

      const result = await getUnreadCountUseCase.execute(params);

      expect(result.count).toBe(3);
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

      const result = await getUnreadCountUseCase.execute(params);

      expect(result.count).toBe(100);
    });

    it('should handle notifications from different organizations', async () => {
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

      // Create notifications in organization1
      await Promise.all(
        Array.from({ length: 3 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization1.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: `Org1 Notification ${i + 1}`,
              description: `This belongs to organization1 ${i + 1}`,
              targetMemberId: member1.id,
              readAt: null,
            },
          }),
        ),
      );

      // Create notifications in organization2
      await Promise.all(
        Array.from({ length: 2 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization2.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: `Org2 Notification ${i + 1}`,
              description: `This belongs to organization2 ${i + 1}`,
              targetMemberId: member2.id,
              readAt: null,
            },
          }),
        ),
      );

      // Get count for organization1
      const params1 = {
        organizationId: organization1.id,
        currentMemberId: member1.id,
      };

      const result1 = await getUnreadCountUseCase.execute(params1);
      expect(result1.count).toBe(3);

      // Get count for organization2
      const params2 = {
        organizationId: organization2.id,
        currentMemberId: member2.id,
      };

      const result2 = await getUnreadCountUseCase.execute(params2);
      expect(result2.count).toBe(2);
    });

    it('should handle notifications for different members', async () => {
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

      // Create notifications for member1
      await Promise.all(
        Array.from({ length: 3 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: `Member1 Notification ${i + 1}`,
              description: `This belongs to member1 ${i + 1}`,
              targetMemberId: member1.id,
              readAt: null,
            },
          }),
        ),
      );

      // Create notifications for member2
      await Promise.all(
        Array.from({ length: 2 }, (_, i) =>
          createNotification({
            data: {
              organizationId: organization.id,
              type: NotificationType.SYSTEM_ANNOUNCEMENT,
              title: `Member2 Notification ${i + 1}`,
              description: `This belongs to member2 ${i + 1}`,
              targetMemberId: member2.id,
              readAt: null,
            },
          }),
        ),
      );

      // Get count for member1
      const params1 = {
        organizationId: organization.id,
        currentMemberId: member1.id,
      };

      const result1 = await getUnreadCountUseCase.execute(params1);
      expect(result1.count).toBe(3);

      // Get count for member2
      const params2 = {
        organizationId: organization.id,
        currentMemberId: member2.id,
      };

      const result2 = await getUnreadCountUseCase.execute(params2);
      expect(result2.count).toBe(2);
    });
  });
});
