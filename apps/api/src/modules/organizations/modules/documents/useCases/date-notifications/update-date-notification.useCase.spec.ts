import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { Sequelize } from 'sequelize-typescript';
import { UpdateDateNotificationUseCase } from './update-date-notification.useCase';
import DocumentDateNotification from '../../../../../../database/models/document-date-notification.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createDocumentDate } from '../../../../../../../tests/factories/documentDate.factory';
import { createDocumentDateNotification } from '../../../../../../../tests/factories/documentDateNotification.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';

describe('UpdateDateNotificationUseCase', () => {
  let module: TestingModule;
  let updateDateNotificationUseCase: UpdateDateNotificationUseCase;
  let sequelize: Sequelize;

  let notificationModel: typeof DocumentDateNotification;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [UpdateDateNotificationUseCase],
    }).compile();

    updateDateNotificationUseCase = module.get<UpdateDateNotificationUseCase>(
      UpdateDateNotificationUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);

    notificationModel = sequelize.models
      .DocumentDateNotification as typeof DocumentDateNotification;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should update notification value only', async () => {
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
          notificationValue: 1,
          notificationUnit: 'days',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        notificationId: notification.id,
        notificationValue: 7,
      };

      const result = await updateDateNotificationUseCase.execute(params);

      expect(result.id).toBe(notification.id);
      expect(result.documentDateId).toBe(documentDate.id);
      expect(result.notificationValue).toBe(7);
      expect(result.notificationUnit).toBe('days'); // Should remain unchanged

      // Verify notification was updated in database
      const updatedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(updatedNotification?.notificationValue).toBe(7);
      expect(updatedNotification?.notificationUnit).toBe('days');
    });

    it('should update notification unit only', async () => {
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
          notificationValue: 1,
          notificationUnit: 'days',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        notificationId: notification.id,
        notificationUnit: 'months' as const,
      };

      const result = await updateDateNotificationUseCase.execute(params);

      expect(result.id).toBe(notification.id);
      expect(result.documentDateId).toBe(documentDate.id);
      expect(result.notificationValue).toBe(1); // Should remain unchanged
      expect(result.notificationUnit).toBe('months');

      // Verify notification was updated in database
      const updatedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(updatedNotification?.notificationValue).toBe(1);
      expect(updatedNotification?.notificationUnit).toBe('months');
    });

    it('should update both value and unit', async () => {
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
          notificationValue: 1,
          notificationUnit: 'days',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        notificationId: notification.id,
        notificationValue: 30,
        notificationUnit: 'months' as const,
      };

      const result = await updateDateNotificationUseCase.execute(params);

      expect(result.id).toBe(notification.id);
      expect(result.documentDateId).toBe(documentDate.id);
      expect(result.notificationValue).toBe(30);
      expect(result.notificationUnit).toBe('months');

      // Verify notification was updated in database
      const updatedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(updatedNotification?.notificationValue).toBe(30);
      expect(updatedNotification?.notificationUnit).toBe('months');
    });

    it('should handle update with no changes', async () => {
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
        // No changes provided
      };

      const result = await updateDateNotificationUseCase.execute(params);

      expect(result.id).toBe(notification.id);
      expect(result.documentDateId).toBe(documentDate.id);
      expect(result.notificationValue).toBe(7);
      expect(result.notificationUnit).toBe('days');

      // Verify notification remains unchanged
      const updatedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(updatedNotification?.notificationValue).toBe(7);
      expect(updatedNotification?.notificationUnit).toBe('days');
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
          notificationValue: 1,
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
          notificationValue: 14,
          notificationUnit: 'days' as const,
        };

        const result = await updateDateNotificationUseCase.execute(
          params,
          transaction,
        );

        expect(result.notificationValue).toBe(14);

        // Verify notification was updated
        const updatedNotification = await notificationModel.findByPk(
          notification.id,
          { transaction },
        );
        expect(updatedNotification?.notificationValue).toBe(14);

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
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
          notificationValue: 1,
          notificationUnit: 'days',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization2.id, // Different organization
        documentId: document.id,
        dateId: documentDate.id,
        notificationId: notification.id,
        notificationValue: 7,
      };

      await expect(
        updateDateNotificationUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.notFound',
      });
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
          notificationValue: 1,
          notificationUnit: 'days',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document2.id, // Different document
        dateId: documentDate.id,
        notificationId: notification.id,
        notificationValue: 7,
      };

      await expect(
        updateDateNotificationUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.dates.notFound',
      });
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
        notificationValue: 7,
      };

      await expect(
        updateDateNotificationUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.dates.notificationNotFound',
      });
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
          notificationValue: 1,
          notificationUnit: 'days',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate2.id, // Different document date
        notificationId: notification.id,
        notificationValue: 7,
      };

      await expect(
        updateDateNotificationUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.dates.notificationNotFound',
      });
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
          notificationValue: 1,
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
          notificationValue: 7,
        };

        await updateDateNotificationUseCase.execute(params, transaction);
      } catch {
        await transaction.rollback();
      }

      // Verify notification was not updated
      const unchangedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(unchangedNotification?.notificationValue).toBe(1);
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

      const notification = await createDocumentDateNotification({
        data: {
          documentDateId: documentDate.id,
          notificationValue: 1,
          notificationUnit: 'days',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        notificationId: notification.id,
        notificationValue: 9999,
      };

      const result = await updateDateNotificationUseCase.execute(params);

      expect(result.notificationValue).toBe(9999);

      const updatedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(updatedNotification?.notificationValue).toBe(9999);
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

      const notification = await createDocumentDateNotification({
        data: {
          documentDateId: documentDate.id,
          notificationValue: 1,
          notificationUnit: 'days',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        notificationId: notification.id,
        notificationValue: 0,
      };

      const result = await updateDateNotificationUseCase.execute(params);

      expect(result.notificationValue).toBe(0);

      const updatedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(updatedNotification?.notificationValue).toBe(0);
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

      const notification = await createDocumentDateNotification({
        data: {
          documentDateId: documentDate.id,
          notificationValue: 1,
          notificationUnit: 'days',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        notificationId: notification.id,
        notificationValue: -5,
      };

      const result = await updateDateNotificationUseCase.execute(params);

      expect(result.notificationValue).toBe(-5);

      const updatedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(updatedNotification?.notificationValue).toBe(-5);
    });

    it('should handle all notification units', async () => {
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
          notificationValue: 1,
          notificationUnit: 'days',
          createdByUserId: user.id,
        },
      });

      const units = ['hours', 'days', 'months'] as const;

      for (const unit of units) {
        const params = {
          organizationId: organization.id,
          documentId: document.id,
          dateId: documentDate.id,
          notificationId: notification.id,
          notificationUnit: unit,
        };

        const result = await updateDateNotificationUseCase.execute(params);

        expect(result.notificationUnit).toBe(unit);

        const updatedNotification = await notificationModel.findByPk(
          notification.id,
        );
        expect(updatedNotification?.notificationUnit).toBe(unit);
      }
    });

    it('should preserve other fields when updating', async () => {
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
          notificationValue: 1,
          notificationUnit: 'days',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        notificationId: notification.id,
        notificationValue: 7,
      };

      const result = await updateDateNotificationUseCase.execute(params);

      expect(result.notificationValue).toBe(7);
      expect(result.createdAt).toBe(notification.createdAt.toISOString());

      const updatedNotification = await notificationModel.findByPk(
        notification.id,
      );
      expect(updatedNotification?.createdByUserId).toBe(user.id);
      expect(updatedNotification?.documentDateId).toBe(documentDate.id);
    });
  });
});
