import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { CreateNotificationUseCase } from './create-notification.useCase';
import { Sequelize } from 'sequelize-typescript';
import Notification from '../../../../../database/models/notification.model';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { NotificationType } from '../../../../../database/enums/notification-type.enum';
import { NotificationSeverity } from '../../../../../database/enums/notification-severity.enum';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { randomUUID } from 'node:crypto';

describe('CreateNotificationUseCase', () => {
  let module: TestingModule;
  let createNotificationUseCase: CreateNotificationUseCase;
  let sequelize: Sequelize;
  let notificationModel: typeof Notification;
  let _memberModel: typeof OrganizationMember;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    createNotificationUseCase = module.get<CreateNotificationUseCase>(
      CreateNotificationUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    notificationModel = sequelize.models.Notification as typeof Notification;
    _memberModel = sequelize.models
      .OrganizationMember as typeof OrganizationMember;
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should create notification with minimal params (system notification)', async () => {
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
        type: NotificationType.SYSTEM_ANNOUNCEMENT,
        title: 'System Announcement',
        description: 'This is a system announcement',
        targetMemberId: member.id,
      };

      const result = await createNotificationUseCase.execute(params);

      expect(result).toMatchObject({
        organizationId: organization.id,
        type: NotificationType.SYSTEM_ANNOUNCEMENT,
        severity: NotificationSeverity.INFO,
        title: 'System Announcement',
        description: 'This is a system announcement',
        targetMemberId: member.id,
        shouldSendEmail: false,
        priority: 0,
        isSystem: false,
        sentByMemberId: null,
        metadata: null,
        readAt: null,
      });

      expect(result.id).toBeDefined();
      expect(result.createdAt).toBeDefined();
      expect(result.updatedAt).toBeDefined();

      // Verify notification was created in database
      const notification = await notificationModel.findByPk(result.id);
      expect(notification).toBeDefined();
      expect(notification?.organizationId).toBe(organization.id);
      expect(notification?.targetMemberId).toBe(member.id);
    });

    it('should create notification with all params (member-to-member)', async () => {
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

      const metadata = {
        documentId: 'doc-123',
        action: 'shared',
        timestamp: new Date().toISOString(),
      };

      const params = {
        organizationId: organization.id,
        type: NotificationType.DOCUMENT_SHARED,
        severity: NotificationSeverity.SUCCESS,
        title: 'Document Shared',
        description: 'A document has been shared with you',
        metadata,
        shouldSendEmail: true,
        priority: 5,
        targetMemberId: targetMember.id,
        sentByMemberId: senderMember.id,
        isSystem: false,
      };

      const result = await createNotificationUseCase.execute(params);

      expect(result).toMatchObject({
        organizationId: organization.id,
        type: NotificationType.DOCUMENT_SHARED,
        severity: NotificationSeverity.SUCCESS,
        title: 'Document Shared',
        description: 'A document has been shared with you',
        metadata,
        targetMemberId: targetMember.id,
        sentByMemberId: senderMember.id,
        shouldSendEmail: true,
        priority: 5,
        isSystem: false,
        readAt: null,
      });

      // Verify notification was created in database
      const notification = await notificationModel.findByPk(result.id);
      expect(notification).toBeDefined();
      expect(notification?.metadata).toEqual(metadata);
    });

    it('should create notification with different severities', async () => {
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
        const params = {
          organizationId: organization.id,
          type: NotificationType.SYSTEM_ANNOUNCEMENT,
          severity,
          title: `${severity} Notification`,
          description: `This is a ${severity} notification`,
          targetMemberId: member.id,
        };

        const result = await createNotificationUseCase.execute(params);

        expect(result.severity).toBe(severity);
      }
    });

    it('should create notification with different types', async () => {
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
        const params = {
          organizationId: organization.id,
          type,
          title: `${type} Notification`,
          description: `This is a ${type} notification`,
          targetMemberId: member.id,
        };

        const result = await createNotificationUseCase.execute(params);

        expect(result.type).toBe(type);
      }
    });

    it('should create notification with priority', async () => {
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
        type: NotificationType.SYSTEM_ANNOUNCEMENT,
        title: 'High Priority Notification',
        description: 'This is a high priority notification',
        targetMemberId: member.id,
        priority: 10,
      };

      const result = await createNotificationUseCase.execute(params);

      expect(result.priority).toBe(10);
    });

    it('should create system notification', async () => {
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
        type: NotificationType.SYSTEM_ANNOUNCEMENT,
        title: 'System Maintenance',
        description: 'System will be down for maintenance',
        targetMemberId: member.id,
        isSystem: true,
      };

      const result = await createNotificationUseCase.execute(params);

      expect(result.isSystem).toBe(true);
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when target member not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        type: NotificationType.SYSTEM_ANNOUNCEMENT,
        title: 'Test Notification',
        description: 'This should fail',
        targetMemberId: randomUUID(),
      };

      await expect(createNotificationUseCase.execute(params)).rejects.toThrow(
        'Membro destinatário não encontrado na organização',
      );
    });

    it('should throw error when target member not in organization', async () => {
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

      const params = {
        organizationId: organization2.id, // Different organization
        type: NotificationType.SYSTEM_ANNOUNCEMENT,
        title: 'Test Notification',
        description: 'This should fail',
        targetMemberId: member.id,
      };

      await expect(createNotificationUseCase.execute(params)).rejects.toThrow(
        'Membro destinatário não encontrado na organização',
      );
    });

    it('should throw error when sender member not found', async () => {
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
        type: NotificationType.DOCUMENT_SHARED,
        title: 'Test Notification',
        description: 'This should fail',
        targetMemberId: member.id,
        sentByMemberId: randomUUID(),
      };

      await expect(createNotificationUseCase.execute(params)).rejects.toThrow(
        'Membro remetente não encontrado na organização',
      );
    });

    it('should throw error when sender member not in organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const targetUser = await createUser({
        data: { email: generateUniqueEmail('target') },
      });

      const senderUser = await createUser({
        data: { email: generateUniqueEmail('sender') },
      });

      const targetMember = await createOrganizationMember({
        data: {
          organizationId: organization1.id,
          userId: targetUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const senderMember = await createOrganizationMember({
        data: {
          organizationId: organization2.id, // Different organization
          userId: senderUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const params = {
        organizationId: organization1.id,
        type: NotificationType.DOCUMENT_SHARED,
        title: 'Test Notification',
        description: 'This should fail',
        targetMemberId: targetMember.id,
        sentByMemberId: senderMember.id,
      };

      await expect(createNotificationUseCase.execute(params)).rejects.toThrow(
        'Membro remetente não encontrado na organização',
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle concurrent notification creation', async () => {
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
        type: NotificationType.SYSTEM_ANNOUNCEMENT,
        title: 'Concurrent Notification',
        description: 'This is a concurrent notification',
        targetMemberId: member.id,
      };

      // Create multiple notifications concurrently
      const promises = Array.from({ length: 5 }, () =>
        createNotificationUseCase.execute(params),
      );

      const results = await Promise.all(promises);

      expect(results).toHaveLength(5);
      expect(results.every((r) => r.targetMemberId === member.id)).toBe(true);

      // Verify all notifications were created
      const notifications = await notificationModel.findAll({
        where: {
          organizationId: organization.id,
          targetMemberId: member.id,
        },
      });
      expect(notifications).toHaveLength(5);
    });

    it('should handle transaction rollback on error', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          type: NotificationType.SYSTEM_ANNOUNCEMENT,
          title: 'Test Notification',
          description: 'This should fail',
          targetMemberId: 'non-existent-member-id',
        };

        await createNotificationUseCase.execute(params, transaction);
      } catch {
        await transaction.rollback();
      }

      // Verify no notification was created
      const notifications = await notificationModel.findAll({
        where: { organizationId: organization.id },
      });
      expect(notifications).toHaveLength(0);
    });

    it('should handle special characters in title and description', async () => {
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

      const params = {
        organizationId: organization.id,
        type: NotificationType.SYSTEM_ANNOUNCEMENT,
        title: specialTitle,
        description: specialDescription,
        targetMemberId: member.id,
      };

      const result = await createNotificationUseCase.execute(params);

      expect(result.title).toBe(specialTitle);
      expect(result.description).toBe(specialDescription);
    });

    it('should handle large metadata objects', async () => {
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

      const largeMetadata = {
        documentId: 'doc-123',
        version: '1.0.0',
        author: {
          id: 'user-123',
          name: 'John Doe',
          email: 'john@example.com',
        },
        permissions: ['read', 'write', 'share'],
        tags: ['important', 'urgent', 'review'],
        history: Array.from({ length: 100 }, (_, i) => ({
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

      const params = {
        organizationId: organization.id,
        type: NotificationType.DOCUMENT_UPDATED,
        title: 'Document Updated',
        description: 'A document has been updated',
        metadata: largeMetadata,
        targetMemberId: member.id,
      };

      const result = await createNotificationUseCase.execute(params);

      expect(result.metadata).toEqual(largeMetadata);

      // Verify metadata was stored correctly in database
      const notification = await notificationModel.findByPk(result.id);
      expect(notification?.metadata).toEqual(largeMetadata);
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

      const params = {
        organizationId: organization.id,
        type: NotificationType.SYSTEM_ANNOUNCEMENT,
        title: 'Simple Notification',
        description: 'This notification has no metadata',
        metadata: null,
        targetMemberId: member.id,
      };

      const result = await createNotificationUseCase.execute(params);

      expect(result.metadata).toBeNull();
    });

    it('should handle notification with undefined metadata', async () => {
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
        type: NotificationType.SYSTEM_ANNOUNCEMENT,
        title: 'Simple Notification',
        description: 'This notification has no metadata',
        targetMemberId: member.id,
        // metadata is undefined
      };

      const result = await createNotificationUseCase.execute(params);

      expect(result.metadata).toBeNull();
    });
  });
});
