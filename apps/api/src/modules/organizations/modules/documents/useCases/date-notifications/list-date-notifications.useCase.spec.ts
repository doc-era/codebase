import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { Sequelize } from 'sequelize-typescript';
import { ListDateNotificationsUseCase } from './list-date-notifications.useCase';
import DocumentDateNotification from '../../../../../../database/models/document-date-notification.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createDocumentDate } from '../../../../../../../tests/factories/documentDate.factory';
import { createDocumentDateNotification } from '../../../../../../../tests/factories/documentDateNotification.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';

describe('ListDateNotificationsUseCase', () => {
  let module: TestingModule;
  let listDateNotificationsUseCase: ListDateNotificationsUseCase;
  let sequelize: Sequelize;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ListDateNotificationsUseCase],
    }).compile();

    listDateNotificationsUseCase = module.get<ListDateNotificationsUseCase>(
      ListDateNotificationsUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list notifications for date with multiple notifications', async () => {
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

      // Create multiple notifications with different values
      await Promise.all([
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

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
      };

      const result = await listDateNotificationsUseCase.execute(params);

      expect(result.notifications).toHaveLength(3);
      expect(
        result.notifications.every((n) => n.documentDateId === documentDate.id),
      ).toBe(true);

      // Verify ordering: by notificationValue DESC, then createdAt ASC
      const values = result.notifications.map((n) => n.notificationValue);
      expect(values).toEqual([30, 7, 1]); // Should be in descending order
    });

    it('should verify ordering by notificationValue DESC, then createdAt ASC', async () => {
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

      // Create notifications with same value but different creation times
      const notification1 = await createDocumentDateNotification({
        data: {
          documentDateId: documentDate.id,
          notificationValue: 7,
          notificationUnit: 'days',
          createdByUserId: user.id,
        },
      });

      // Wait a bit to ensure different createdAt
      await new Promise((resolve) => setTimeout(resolve, 10));

      const notification2 = await createDocumentDateNotification({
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
      };

      const result = await listDateNotificationsUseCase.execute(params);

      expect(result.notifications).toHaveLength(2);

      // Both should have same value (7), but should be ordered by createdAt ASC
      expect(result.notifications[0].notificationValue).toBe(7);
      expect(result.notifications[1].notificationValue).toBe(7);
      expect(result.notifications[0].id).toBe(notification1.id); // First created should come first
      expect(result.notifications[1].id).toBe(notification2.id);
    });

    it('should return empty array when no notifications', async () => {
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
      };

      const result = await listDateNotificationsUseCase.execute(params);

      expect(result.notifications).toHaveLength(0);
    });

    it('should list with different notification units', async () => {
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

      // Create notifications with different units but same value
      await Promise.all(
        units.map((unit) =>
          createDocumentDateNotification({
            data: {
              documentDateId: documentDate.id,
              notificationValue: 1,
              notificationUnit: unit,
              createdByUserId: user.id,
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
      };

      const result = await listDateNotificationsUseCase.execute(params);

      expect(result.notifications).toHaveLength(3);
      expect(result.notifications.every((n) => n.notificationValue === 1)).toBe(
        true,
      );

      const resultUnits = result.notifications.map((n) => n.notificationUnit);
      expect(resultUnits).toContain('hours');
      expect(resultUnits).toContain('days');
      expect(resultUnits).toContain('months');
    });

    it('should list with different notification values', async () => {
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

      const values = [1, 7, 30, 365];

      // Create notifications with different values
      await Promise.all(
        values.map((value) =>
          createDocumentDateNotification({
            data: {
              documentDateId: documentDate.id,
              notificationValue: value,
              notificationUnit: 'days',
              createdByUserId: user.id,
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
      };

      const result = await listDateNotificationsUseCase.execute(params);

      expect(result.notifications).toHaveLength(4);

      // Should be ordered by value DESC
      const resultValues = result.notifications.map((n) => n.notificationValue);
      expect(resultValues).toEqual([365, 30, 7, 1]);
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
        };

        const result = await listDateNotificationsUseCase.execute(
          params,
          transaction,
        );

        expect(result.notifications).toHaveLength(1);
        expect(result.notifications[0].id).toBe(notification.id);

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

      const params = {
        organizationId: organization2.id, // Different organization
        documentId: document.id,
        dateId: documentDate.id,
      };

      await expect(
        listDateNotificationsUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.notFound',
      });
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
      };

      await expect(
        listDateNotificationsUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.dates.notFound',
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

      const params = {
        organizationId: organization.id,
        documentId: document2.id, // Different document
        dateId: documentDate.id,
      };

      await expect(
        listDateNotificationsUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.dates.notFound',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle list with many notifications (10+)', async () => {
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

      // Create 15 notifications with different values
      await Promise.all(
        Array.from({ length: 15 }, (_, i) =>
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

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
      };

      const result = await listDateNotificationsUseCase.execute(params);

      expect(result.notifications).toHaveLength(15);

      // Should be ordered by value DESC
      const values = result.notifications.map((n) => n.notificationValue);
      const expectedValues = Array.from({ length: 15 }, (_, i) => 15 - i);
      expect(values).toEqual(expectedValues);
    });

    it('should handle notifications with same value (verify createdAt ordering)', async () => {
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

      // Create 5 notifications with same value but different creation times
      const notifications = await Promise.all(
        Array.from({ length: 5 }, (_, i) => {
          // Add small delay to ensure different createdAt
          return new Promise<DocumentDateNotification>((resolve) => {
            setTimeout(async () => {
              const notification = await createDocumentDateNotification({
                data: {
                  documentDateId: documentDate.id,
                  notificationValue: 7,
                  notificationUnit: 'days',
                  createdByUserId: user.id,
                },
              });
              resolve(notification);
            }, i * 10);
          });
        }),
      );

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
      };

      const result = await listDateNotificationsUseCase.execute(params);

      expect(result.notifications).toHaveLength(5);
      expect(result.notifications.every((n) => n.notificationValue === 7)).toBe(
        true,
      );

      // Should be ordered by createdAt ASC (first created first)
      const ids = result.notifications.map((n) => n.id);
      const expectedIds = notifications.map((n) => n.id);
      expect(ids).toEqual(expectedIds);
    });

    it('should handle special characters in document name', async () => {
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
      };

      const result = await listDateNotificationsUseCase.execute(params);

      expect(result.notifications).toHaveLength(1);
      expect(result.notifications[0].id).toBe(notification.id);
    });

    it('should handle special characters in date label', async () => {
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
      };

      const result = await listDateNotificationsUseCase.execute(params);

      expect(result.notifications).toHaveLength(1);
      expect(result.notifications[0].id).toBe(notification.id);
    });

    it('should handle mixed notification units and values', async () => {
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

      // Create notifications with mixed units and values
      await Promise.all([
        createDocumentDateNotification({
          data: {
            documentDateId: documentDate.id,
            notificationValue: 1,
            notificationUnit: 'hours',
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
            notificationValue: 1,
            notificationUnit: 'months',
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

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
      };

      const result = await listDateNotificationsUseCase.execute(params);

      expect(result.notifications).toHaveLength(4);

      // Should be ordered by value DESC, then createdAt ASC
      const values = result.notifications.map((n) => n.notificationValue);
      expect(values).toEqual([30, 7, 1, 1]); // 30, 7, then the two 1s in creation order
    });

    it('should handle zero and negative notification values', async () => {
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

      const values = [0, -5, 1, 7];

      // Create notifications with different values including zero and negative
      await Promise.all(
        values.map((value) =>
          createDocumentDateNotification({
            data: {
              documentDateId: documentDate.id,
              notificationValue: value,
              notificationUnit: 'days',
              createdByUserId: user.id,
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
      };

      const result = await listDateNotificationsUseCase.execute(params);

      expect(result.notifications).toHaveLength(4);

      // Should be ordered by value DESC
      const resultValues = result.notifications.map((n) => n.notificationValue);
      expect(resultValues).toEqual([7, 7, 1, -5]);
    });
  });
});
