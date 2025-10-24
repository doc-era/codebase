import { Test, TestingModule } from '@nestjs/testing';
import { Sequelize } from 'sequelize-typescript';
import { AppModule } from '../../../../../../app.module';
import { CreateDateNotificationUseCase } from './create-date-notification.useCase';
import DocumentDateNotification from '../../../../../../database/models/document-date-notification.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createDocumentDate } from '../../../../../../../tests/factories/documentDate.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';

describe('CreateDateNotificationUseCase', () => {
  let module: TestingModule;
  let createDateNotificationUseCase: CreateDateNotificationUseCase;
  let sequelize: Sequelize;

  let notificationModel: typeof DocumentDateNotification;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    createDateNotificationUseCase = module.get<CreateDateNotificationUseCase>(
      CreateDateNotificationUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);

    notificationModel = sequelize.models
      .DocumentDateNotification as typeof DocumentDateNotification;
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should create notification with hours unit', async () => {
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
        notificationValue: 24,
        notificationUnit: 'hours' as const,
        createdByUserId: user.id,
      };

      const result = await createDateNotificationUseCase.execute(params);

      expect(result.id).toBeDefined();
      expect(result.documentDateId).toBe(documentDate.id);
      expect(result.notificationValue).toBe(24);
      expect(result.notificationUnit).toBe('hours');
      expect(result.createdAt).toBeDefined();

      // Verify notification was created in database
      const notification = await notificationModel.findByPk(result.id);
      expect(notification).toBeDefined();
      expect(notification?.documentDateId).toBe(documentDate.id);
      expect(notification?.notificationValue).toBe(24);
      expect(notification?.notificationUnit).toBe('hours');
      expect(notification?.createdByUserId).toBe(user.id);
    });

    it('should create notification with days unit', async () => {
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
        notificationValue: 7,
        notificationUnit: 'days' as const,
        createdByUserId: user.id,
      };

      const result = await createDateNotificationUseCase.execute(params);

      expect(result.notificationValue).toBe(7);
      expect(result.notificationUnit).toBe('days');

      const notification = await notificationModel.findByPk(result.id);
      expect(notification?.notificationValue).toBe(7);
      expect(notification?.notificationUnit).toBe('days');
    });

    it('should create notification with months unit', async () => {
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
        notificationValue: 3,
        notificationUnit: 'months' as const,
        createdByUserId: user.id,
      };

      const result = await createDateNotificationUseCase.execute(params);

      expect(result.notificationValue).toBe(3);
      expect(result.notificationUnit).toBe('months');

      const notification = await notificationModel.findByPk(result.id);
      expect(notification?.notificationValue).toBe(3);
      expect(notification?.notificationUnit).toBe('months');
    });

    it('should create notification with different values', async () => {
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

      const testCases = [
        { value: 1, unit: 'hours' as const },
        { value: 7, unit: 'days' as const },
        { value: 30, unit: 'days' as const },
        { value: 365, unit: 'days' as const },
        { value: 12, unit: 'months' as const },
      ];

      for (const testCase of testCases) {
        const params = {
          organizationId: organization.id,
          documentId: document.id,
          dateId: documentDate.id,
          notificationValue: testCase.value,
          notificationUnit: testCase.unit,
          createdByUserId: user.id,
        };

        const result = await createDateNotificationUseCase.execute(params);

        expect(result.notificationValue).toBe(testCase.value);
        expect(result.notificationUnit).toBe(testCase.unit);

        const notification = await notificationModel.findByPk(result.id);
        expect(notification?.notificationValue).toBe(testCase.value);
        expect(notification?.notificationUnit).toBe(testCase.unit);
      }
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

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          documentId: document.id,
          dateId: documentDate.id,
          notificationValue: 5,
          notificationUnit: 'days' as const,
          createdByUserId: user.id,
        };

        const result = await createDateNotificationUseCase.execute(
          params,
          transaction,
        );

        expect(result.id).toBeDefined();

        // Verify notification was created
        const notification = await notificationModel.findByPk(result.id, {
          transaction,
        });
        expect(notification).toBeDefined();

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });

    it('should handle concurrent notification creation for same date', async () => {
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

      // Create multiple notifications concurrently
      const results = await Promise.all(
        Array.from({ length: 5 }, (_, i) => {
          const params = {
            organizationId: organization.id,
            documentId: document.id,
            dateId: documentDate.id,
            notificationValue: i + 1,
            notificationUnit: 'days' as const,
            createdByUserId: user.id,
          };

          return createDateNotificationUseCase.execute(params);
        }),
      );

      expect(results).toHaveLength(5);
      expect(results.every((r) => r.id)).toBe(true);

      // Verify all notifications were created
      const notifications = await Promise.all(
        results.map((r) => notificationModel.findByPk(r.id)),
      );
      expect(notifications.every((n) => n !== null)).toBe(true);
    });

    it('should create multiple notifications for same date with different values', async () => {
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

      const notifications = [
        { value: 1, unit: 'hours' as const },
        { value: 1, unit: 'days' as const },
        { value: 1, unit: 'months' as const },
        { value: 7, unit: 'days' as const },
        { value: 30, unit: 'days' as const },
      ];

      const results = await Promise.all(
        notifications.map((notification) => {
          const params = {
            organizationId: organization.id,
            documentId: document.id,
            dateId: documentDate.id,
            notificationValue: notification.value,
            notificationUnit: notification.unit,
            createdByUserId: user.id,
          };

          return createDateNotificationUseCase.execute(params);
        }),
      );

      expect(results).toHaveLength(5);

      // Verify all notifications were created
      const createdNotifications = await Promise.all(
        results.map((r) => notificationModel.findByPk(r.id)),
      );
      expect(createdNotifications.every((n) => n !== null)).toBe(true);

      // Verify all belong to the same document date
      expect(
        createdNotifications.every(
          (n) => n?.documentDateId === documentDate.id,
        ),
      ).toBe(true);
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

      const params = {
        organizationId: organization2.id, // Different organization
        documentId: document.id,
        dateId: documentDate.id,
        notificationValue: 1,
        notificationUnit: 'days' as const,
        createdByUserId: user.id,
      };

      await expect(
        createDateNotificationUseCase.execute(params),
      ).rejects.toThrow('Documento não encontrado');
    });

    it('should throw error when document date not found', async () => {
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

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: randomUUID(), // Non-existent document date
        notificationValue: 1,
        notificationUnit: 'days' as const,
        createdByUserId: user.id,
      };

      await expect(
        createDateNotificationUseCase.execute(params),
      ).rejects.toThrow('Data do documento não encontrada');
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

      const params = {
        organizationId: organization.id,
        documentId: document2.id, // Different document
        dateId: documentDate.id,
        notificationValue: 1,
        notificationUnit: 'days' as const,
        createdByUserId: user.id,
      };

      await expect(
        createDateNotificationUseCase.execute(params),
      ).rejects.toThrow('Data do documento não encontrada');
    });

    it('should handle transaction rollback on error', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const beforeCount = await notificationModel.count();
      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          documentId: randomUUID(), // Non-existent document
          dateId: randomUUID(),
          notificationValue: 1,
          notificationUnit: 'days' as const,
          createdByUserId: user.id,
        };

        await createDateNotificationUseCase.execute(params, transaction);
      } catch {
        await transaction.rollback();
      }

      // Verify no notifications were created
      const notificationCount = await notificationModel.count();
      expect(notificationCount).toBe(beforeCount);
    });
  });

  describe('Edge Cases', () => {
    it('should handle large notification values', async () => {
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
        notificationValue: 9999,
        notificationUnit: 'days' as const,
        createdByUserId: user.id,
      };

      const result = await createDateNotificationUseCase.execute(params);

      expect(result.notificationValue).toBe(9999);

      const notification = await notificationModel.findByPk(result.id);
      expect(notification?.notificationValue).toBe(9999);
    });

    it('should handle zero notification value', async () => {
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
        notificationValue: 0,
        notificationUnit: 'days' as const,
        createdByUserId: user.id,
      };

      const result = await createDateNotificationUseCase.execute(params);

      expect(result.notificationValue).toBe(0);

      const notification = await notificationModel.findByPk(result.id);
      expect(notification?.notificationValue).toBe(0);
    });

    it('should handle negative notification value', async () => {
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
        notificationValue: -5,
        notificationUnit: 'days' as const,
        createdByUserId: user.id,
      };

      const result = await createDateNotificationUseCase.execute(params);

      expect(result.notificationValue).toBe(-5);

      const notification = await notificationModel.findByPk(result.id);
      expect(notification?.notificationValue).toBe(-5);
    });

    it('should handle document with special characters in name', async () => {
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

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        notificationValue: 1,
        notificationUnit: 'days' as const,
        createdByUserId: user.id,
      };

      const result = await createDateNotificationUseCase.execute(params);

      expect(result.id).toBeDefined();

      const notification = await notificationModel.findByPk(result.id);
      expect(notification).toBeDefined();
    });

    it('should handle document date with special characters in label', async () => {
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

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        notificationValue: 1,
        notificationUnit: 'days' as const,
        createdByUserId: user.id,
      };

      const result = await createDateNotificationUseCase.execute(params);

      expect(result.id).toBeDefined();

      const notification = await notificationModel.findByPk(result.id);
      expect(notification).toBeDefined();
    });
  });
});
