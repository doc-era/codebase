import { Test, TestingModule } from '@nestjs/testing';
import { Sequelize } from 'sequelize-typescript';
import { AppModule } from '../../../../../../app.module';
import { DeleteDateNotificationUseCase } from './delete-date-notification.useCase';
import DocumentDateNotification from '../../../../../../database/models/document-date-notification.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createDocumentDate } from '../../../../../../../tests/factories/documentDate.factory';
import { createDocumentDateNotification } from '../../../../../../../tests/factories/documentDateNotification.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';

describe('DeleteDateNotificationUseCase', () => {
  let module: TestingModule;
  let deleteDateNotificationUseCase: DeleteDateNotificationUseCase;
  let sequelize: Sequelize;

  let notificationModel: typeof DocumentDateNotification;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    deleteDateNotificationUseCase = module.get<DeleteDateNotificationUseCase>(
      DeleteDateNotificationUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);

    notificationModel = sequelize.models
      .DocumentDateNotification as typeof DocumentDateNotification;
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should delete notification successfully', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Important Date',
          date: new Date('2024-12-31'),
          createdByUserId: user.id,
        },
      });

      const notification = await createDocumentDateNotification({
        data: {
          documentDateId: documentDate.id,
          notificationValue: 7,
          notificationUnit: 'days',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        notificationId: notification.id,
      };

      const result = await deleteDateNotificationUseCase.execute(params);

      expect(result.success).toBe(true);

      // Verify notification was deleted from database
      const deletedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(deletedNotification).toBeNull();
    });

    it('should work with transaction', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Important Date',
          date: new Date('2024-12-31'),
          createdByUserId: user.id,
        },
      });

      const notification = await createDocumentDateNotification({
        data: {
          documentDateId: documentDate.id,
          notificationValue: 7,
          notificationUnit: 'days',
          createdByUserId: user.id,
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          documentId: document.id,
          dateId: documentDate.id,
          notificationId: notification.id,
        };

        const result = await deleteDateNotificationUseCase.execute(
          params,
          transaction,
        );

        expect(result.success).toBe(true);

        // Verify notification was deleted
        const deletedNotification = await notificationModel.findByPk(
          notification.id,
          { transaction },
        );
        expect(deletedNotification).toBeNull();

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });

    it('should handle multiple notifications for same date', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Important Date',
          date: new Date('2024-12-31'),
          createdByUserId: user.id,
        },
      });

      // Create multiple notifications
      const notifications = await Promise.all([
        createDocumentDateNotification({
          data: {
            documentDateId: documentDate.id,
            notificationValue: 1,
            notificationUnit: 'days',
            createdByUserId: user.id,
          },
        }),
        createDocumentDateNotification({
          data: {
            documentDateId: documentDate.id,
            notificationValue: 7,
            notificationUnit: 'days',
            createdByUserId: user.id,
          },
        }),
        createDocumentDateNotification({
          data: {
            documentDateId: documentDate.id,
            notificationValue: 30,
            notificationUnit: 'days',
            createdByUserId: user.id,
          },
        }),
      ]);

      // Delete one notification
      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        notificationId: notifications[1].id,
      };

      const result = await deleteDateNotificationUseCase.execute(params);

      expect(result.success).toBe(true);

      // Verify only the specified notification was deleted
      const deletedNotification = await notificationModel.findByPk(
        notifications[1].id,
      );
      expect(deletedNotification).toBeNull();

      // Verify other notifications still exist
      const remainingNotifications = await Promise.all([
        notificationModel.findByPk(notifications[0].id),
        notificationModel.findByPk(notifications[2].id),
      ]);
      expect(remainingNotifications.every((n) => n !== null)).toBe(true);
    });

    it('should handle concurrent deletions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Important Date',
          date: new Date('2024-12-31'),
          createdByUserId: user.id,
        },
      });

      // Create multiple notifications
      const notifications = await Promise.all(
        Array.from({ length: 5 }, (_, i) =>
          createDocumentDateNotification({
            data: {
              documentDateId: documentDate.id,
              notificationValue: i + 1,
              notificationUnit: 'days',
              createdByUserId: user.id,
            },
          }),
        ),
      );

      // Delete multiple notifications concurrently
      const results = await Promise.all(
        notifications.map((notification) => {
          const params = {
            organizationId: organization.id,
            documentId: document.id,
            dateId: documentDate.id,
            notificationId: notification.id,
          };

          return deleteDateNotificationUseCase.execute(params);
        }),
      );

      expect(results).toHaveLength(5);
      expect(results.every((r) => r.success)).toBe(true);

      // Verify all notifications were deleted
      const deletedNotifications = await Promise.all(
        notifications.map((n) => notificationModel.findByPk(n.id)),
      );
      expect(deletedNotifications.every((n) => n === null)).toBe(true);
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when document not in organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization1.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Important Date',
          date: new Date('2024-12-31'),
          createdByUserId: user.id,
        },
      });

      const notification = await createDocumentDateNotification({
        data: {
          documentDateId: documentDate.id,
          notificationValue: 7,
          notificationUnit: 'days',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization2.id, // Different organization
        documentId: document.id,
        dateId: documentDate.id,
        notificationId: notification.id,
      };

      await expect(
        deleteDateNotificationUseCase.execute(params),
      ).rejects.toThrow('Documento não encontrado');
    });

    it('should throw error when document date not in document', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document1 = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document 1',
          createdByUserId: user.id,
        },
      });

      const document2 = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document 2',
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document1.id,
          label: 'Important Date',
          date: new Date('2024-12-31'),
          createdByUserId: user.id,
        },
      });

      const notification = await createDocumentDateNotification({
        data: {
          documentDateId: documentDate.id,
          notificationValue: 7,
          notificationUnit: 'days',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document2.id, // Different document
        dateId: documentDate.id,
        notificationId: notification.id,
      };

      await expect(
        deleteDateNotificationUseCase.execute(params),
      ).rejects.toThrow('Data do documento não encontrada');
    });

    it('should throw error when notification not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Important Date',
          date: new Date('2024-12-31'),
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        notificationId: randomUUID(), // Non-existent notification
      };

      await expect(
        deleteDateNotificationUseCase.execute(params),
      ).rejects.toThrow('Notificação não encontrada');
    });

    it('should throw error when notification not in document date', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const documentDate1 = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Important Date 1',
          date: new Date('2024-12-31'),
          createdByUserId: user.id,
        },
      });

      const documentDate2 = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Important Date 2',
          date: new Date('2024-12-30'),
          createdByUserId: user.id,
        },
      });

      const notification = await createDocumentDateNotification({
        data: {
          documentDateId: documentDate1.id,
          notificationValue: 7,
          notificationUnit: 'days',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate2.id, // Different document date
        notificationId: notification.id,
      };

      await expect(
        deleteDateNotificationUseCase.execute(params),
      ).rejects.toThrow('Notificação não encontrada');
    });

    it('should handle transaction rollback on error', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Important Date',
          date: new Date('2024-12-31'),
          createdByUserId: user.id,
        },
      });

      const notification = await createDocumentDateNotification({
        data: {
          documentDateId: documentDate.id,
          notificationValue: 7,
          notificationUnit: 'days',
          createdByUserId: user.id,
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          documentId: document.id,
          dateId: documentDate.id,
          notificationId: randomUUID(), // Non-existent notification
        };

        await deleteDateNotificationUseCase.execute(params, transaction);
      } catch {
        await transaction.rollback();
      }

      // Verify notification was not deleted
      const unchangedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(unchangedNotification).toBeDefined();
    });
  });

  describe('Edge Cases', () => {
    it('should handle delete already deleted notification', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Important Date',
          date: new Date('2024-12-31'),
          createdByUserId: user.id,
        },
      });

      const notification = await createDocumentDateNotification({
        data: {
          documentDateId: documentDate.id,
          notificationValue: 7,
          notificationUnit: 'days',
          createdByUserId: user.id,
        },
      });

      // Delete notification first time
      const params1 = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        notificationId: notification.id,
      };

      const result1 = await deleteDateNotificationUseCase.execute(params1);
      expect(result1.success).toBe(true);

      // Try to delete same notification again
      const params2 = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        notificationId: notification.id,
      };

      await expect(
        deleteDateNotificationUseCase.execute(params2),
      ).rejects.toThrow('Notificação não encontrada');
    });

    it('should handle delete with different notification units', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Important Date',
          date: new Date('2024-12-31'),
          createdByUserId: user.id,
        },
      });

      const units = ['hours', 'days', 'months'] as const;

      for (const unit of units) {
        const notification = await createDocumentDateNotification({
          data: {
            documentDateId: documentDate.id,
            notificationValue: 1,
            notificationUnit: unit,
            createdByUserId: user.id,
          },
        });

        const params = {
          organizationId: organization.id,
          documentId: document.id,
          dateId: documentDate.id,
          notificationId: notification.id,
        };

        const result = await deleteDateNotificationUseCase.execute(params);

        expect(result.success).toBe(true);

        const deletedNotification = await notificationModel.findByPk(
          notification.id,
        );
        expect(deletedNotification).toBeNull();
      }
    });

    it('should handle delete with different notification values', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Important Date',
          date: new Date('2024-12-31'),
          createdByUserId: user.id,
        },
      });

      const values = [0, 1, 7, 30, 365, 9999, -5];

      for (const value of values) {
        const notification = await createDocumentDateNotification({
          data: {
            documentDateId: documentDate.id,
            notificationValue: value,
            notificationUnit: 'days',
            createdByUserId: user.id,
          },
        });

        const params = {
          organizationId: organization.id,
          documentId: document.id,
          dateId: documentDate.id,
          notificationId: notification.id,
        };

        const result = await deleteDateNotificationUseCase.execute(params);

        expect(result.success).toBe(true);

        const deletedNotification = await notificationModel.findByPk(
          notification.id,
        );
        expect(deletedNotification).toBeNull();
      }
    });

    it('should handle delete with special characters in document name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const specialName =
        'Documento & Especial: @#$%^&*() - Unicode: ção, ñ, émojis 🚀';
      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: specialName,
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Important Date',
          date: new Date('2024-12-31'),
          createdByUserId: user.id,
        },
      });

      const notification = await createDocumentDateNotification({
        data: {
          documentDateId: documentDate.id,
          notificationValue: 7,
          notificationUnit: 'days',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        notificationId: notification.id,
      };

      const result = await deleteDateNotificationUseCase.execute(params);

      expect(result.success).toBe(true);

      const deletedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(deletedNotification).toBeNull();
    });

    it('should handle delete with special characters in date label', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const specialLabel =
        'Data & Especial: @#$%^&*() - Unicode: ção, ñ, émojis 🚀';
      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: specialLabel,
          date: new Date('2024-12-31'),
          createdByUserId: user.id,
        },
      });

      const notification = await createDocumentDateNotification({
        data: {
          documentDateId: documentDate.id,
          notificationValue: 7,
          notificationUnit: 'days',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        notificationId: notification.id,
      };

      const result = await deleteDateNotificationUseCase.execute(params);

      expect(result.success).toBe(true);

      const deletedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(deletedNotification).toBeNull();
    });
  });
});
