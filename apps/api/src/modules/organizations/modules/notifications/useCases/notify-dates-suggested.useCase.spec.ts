import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { CreateNotificationUseCase } from './create-notification.useCase';
import { Sequelize } from 'sequelize-typescript';
import { NotifyDatesSuggestedUseCase } from './notify-dates-suggested.useCase';
import Document from '../../../../../database/models/document.model';
import Notification from '../../../../../database/models/notification.model';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { NotificationType } from '../../../../../database/enums/notification-type.enum';
import { NotificationSeverity } from '../../../../../database/enums/notification-severity.enum';
import { randomUUID } from 'node:crypto';
import { createCustomer } from '../../../../../../tests/factories/customer.factory';
import { createCustomerAccount } from '../../../../../../tests/factories/customerAccount.factory';

describe('NotifyDatesSuggestedUseCase', () => {
  let module: TestingModule;
  let notifyDatesSuggestedUseCase: NotifyDatesSuggestedUseCase;
  let sequelize: Sequelize;
  let documentModel: typeof Document;
  let notificationModel: typeof Notification;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [NotifyDatesSuggestedUseCase, CreateNotificationUseCase],
    }).compile();

    notifyDatesSuggestedUseCase = module.get<NotifyDatesSuggestedUseCase>(
      NotifyDatesSuggestedUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    documentModel = sequelize.models.Document as typeof Document;

    notificationModel = sequelize.models.Notification as typeof Notification;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should create notification for single date found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('creator') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const document = await documentModel.create({
        organizationId: organization.id,
        name: 'Test Document',
        description: 'Test document description',
        createdByUserId: user.id,
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        documentVersionId: randomUUID(),
        datesCount: 1,
      };

      const result = await notifyDatesSuggestedUseCase.execute(params);

      expect(result.notificationId).toBeDefined();

      // Verify notification was created
      const notification = await notificationModel.findByPk(
        result.notificationId,
      );
      expect(notification).toBeDefined();
      expect(notification?.organizationId).toBe(organization.id);
      expect(notification?.targetMemberId).toBe(member.id);
      expect(notification?.type).toBe(
        NotificationType.DOCUMENT_DATES_SUGGESTED,
      );
      expect(notification?.severity).toBe(NotificationSeverity.INFO);
      expect(notification?.title).toBe('1 data encontrada no documento');
      expect(notification?.description).toBe(
        'Encontramos 1 data importante no documento "Test Document". Revise e aceite as sugestões para criar lembretes.',
      );
      expect(notification?.metadata).toEqual({
        documentId: document.id,
        documentVersionId: params.documentVersionId,
        datesCount: 1,
      });
      expect(notification?.isSystem).toBe(true);
      expect(notification?.shouldSendEmail).toBe(false);
      expect(notification?.priority).toBe(5);
    });

    it('should create notification for multiple dates found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('creator') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const document = await documentModel.create({
        organizationId: organization.id,
        name: 'Test Document',
        description: 'Test document description',
        createdByUserId: user.id,
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        documentVersionId: randomUUID(),
        datesCount: 5,
      };

      const result = await notifyDatesSuggestedUseCase.execute(params);

      expect(result.notificationId).toBeDefined();

      // Verify notification was created
      const notification = await notificationModel.findByPk(
        result.notificationId,
      );
      expect(notification).toBeDefined();
      expect(notification?.title).toBe('5 datas encontradas no documento');
      expect(notification?.description).toBe(
        'Encontramos 5 datas importantes no documento "Test Document". Revise e aceite as sugestões para criar lembretes.',
      );
      expect(notification?.metadata).toEqual({
        documentId: document.id,
        documentVersionId: params.documentVersionId,
        datesCount: 5,
      });
    });

    it('should handle different date counts correctly', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('creator') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const document = await documentModel.create({
        organizationId: organization.id,
        name: 'Test Document',
        description: 'Test document description',
        createdByUserId: user.id,
      });

      const testCases = [
        { count: 0, expectedTitle: '0 datas encontradas no documento' },
        { count: 1, expectedTitle: '1 data encontrada no documento' },
        { count: 2, expectedTitle: '2 datas encontradas no documento' },
        { count: 10, expectedTitle: '10 datas encontradas no documento' },
        { count: 100, expectedTitle: '100 datas encontradas no documento' },
      ];

      for (const testCase of testCases) {
        const params = {
          organizationId: organization.id,
          documentId: document.id,
          documentVersionId: randomUUID(),
          datesCount: testCase.count,
        };

        const result = await notifyDatesSuggestedUseCase.execute(params);

        const notification = await notificationModel.findByPk(
          result.notificationId,
        );
        expect(notification?.title).toBe(testCase.expectedTitle);
      }
    });

    it('should handle document with special characters in name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('creator') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const specialName =
        'Documento & Especial: @#$%^&*() - Unicode: ção, ñ, émojis 🚀';
      const document = await documentModel.create({
        organizationId: organization.id,
        name: specialName,
        description: 'Test document description',
        createdByUserId: user.id,
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        documentVersionId: randomUUID(),
        datesCount: 3,
      };

      const result = await notifyDatesSuggestedUseCase.execute(params);

      const notification = await notificationModel.findByPk(
        result.notificationId,
      );
      expect(notification?.description).toContain(specialName);
    });

    it('should work with transaction', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('creator') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const document = await documentModel.create({
        organizationId: organization.id,
        name: 'Test Document',
        description: 'Test document description',
        createdByUserId: user.id,
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          documentId: document.id,
          documentVersionId: randomUUID(),
          datesCount: 2,
        };

        const result = await notifyDatesSuggestedUseCase.execute(
          params,
          transaction,
        );

        expect(result.notificationId).toBeDefined();

        // Verify notification was created
        const notification = await notificationModel.findByPk(
          result.notificationId,
          { transaction },
        );
        expect(notification).toBeDefined();

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });
  });

  describe('Document a client sent through the portal', () => {
    it('skips the notification (no member created it) instead of failing', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      const user = await createUser({
        data: { email: generateUniqueEmail('member') },
      });
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      const customer = await createCustomer({
        data: { organizationId: organization.id, createdByMemberId: member.id },
      });
      const account = await createCustomerAccount({
        organizationId: organization.id,
        customerId: customer.id,
      });
      const document = await documentModel.create({
        organizationId: organization.id,
        name: 'Enviado pelo cliente',
        createdByCustomerAccountId: account.id,
      } as any);

      const result = await notifyDatesSuggestedUseCase.execute({
        organizationId: organization.id,
        documentId: document.id,
        documentVersionId: randomUUID(),
        datesCount: 2,
      });

      expect(result.notificationId).toBeNull();
      expect(
        await notificationModel.count({
          where: { organizationId: organization.id },
        }),
      ).toBe(0);
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when document not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        documentId: randomUUID(),
        documentVersionId: randomUUID(),
        datesCount: 1,
      };

      await expect(
        notifyDatesSuggestedUseCase.execute(params),
      ).rejects.toMatchObject({
        code: 'errors.documents.notFound',
        status: 404,
      });
    });

    it('should throw error when document not in organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('creator') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization1.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const document = await documentModel.create({
        organizationId: organization1.id,
        name: 'Test Document',
        description: 'Test document description',
        createdByUserId: user.id,
      });

      const params = {
        organizationId: organization2.id, // Different organization
        documentId: document.id,
        documentVersionId: randomUUID(),
        datesCount: 1,
      };

      await expect(
        notifyDatesSuggestedUseCase.execute(params),
      ).rejects.toMatchObject({
        code: 'errors.documents.notFound',
        status: 404,
      });
    });

    it('should throw error when creator member not found in organization', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('creator') },
      });

      // Create document but don't create member in organization
      const document = await documentModel.create({
        organizationId: organization.id,
        name: 'Test Document',
        description: 'Test document description',
        createdByUserId: user.id,
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        documentVersionId: randomUUID(),
        datesCount: 1,
      };

      await expect(
        notifyDatesSuggestedUseCase.execute(params),
      ).rejects.toMatchObject({
        code: 'errors.notifications.documentCreatorNotMember',
        status: 404,
      });
    });

    it('should handle transaction rollback on error', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          documentId: randomUUID(), // Non-existent document
          documentVersionId: randomUUID(),
          datesCount: 1,
        };

        await notifyDatesSuggestedUseCase.execute(params, transaction);
      } catch {
        await transaction.rollback();
      }

      // Verify no notifications were created
      const notificationCount = await notificationModel.count({
        where: { organizationId: organization.id },
      });
      expect(notificationCount).toBe(0);
    });
  });

  describe('Edge Cases', () => {
    it('should handle document with empty name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('creator') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const document = await documentModel.create({
        organizationId: organization.id,
        name: '',
        description: 'Test document description',
        createdByUserId: user.id,
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        documentVersionId: randomUUID(),
        datesCount: 1,
      };

      const result = await notifyDatesSuggestedUseCase.execute(params);

      const notification = await notificationModel.findByPk(
        result.notificationId,
      );
      expect(notification?.description).toContain('""');
    });

    it('should handle document with null description', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('creator') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const document = await documentModel.create({
        organizationId: organization.id,
        name: 'Test Document',
        description: null,
        createdByUserId: user.id,
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        documentVersionId: randomUUID(),
        datesCount: 3,
      };

      const result = await notifyDatesSuggestedUseCase.execute(params);

      expect(result.notificationId).toBeDefined();
    });

    it('should handle large date counts', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('creator') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const document = await documentModel.create({
        organizationId: organization.id,
        name: 'Test Document',
        description: 'Test document description',
        createdByUserId: user.id,
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        documentVersionId: randomUUID(),
        datesCount: 1000,
      };

      const result = await notifyDatesSuggestedUseCase.execute(params);

      const notification = await notificationModel.findByPk(
        result.notificationId,
      );
      expect(notification?.title).toBe('1000 datas encontradas no documento');
      expect(notification?.metadata.datesCount).toBe(1000);
    });

    it('should handle zero date count', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('creator') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const document = await documentModel.create({
        organizationId: organization.id,
        name: 'Test Document',
        description: 'Test document description',
        createdByUserId: user.id,
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        documentVersionId: randomUUID(),
        datesCount: 0,
      };

      const result = await notifyDatesSuggestedUseCase.execute(params);

      const notification = await notificationModel.findByPk(
        result.notificationId,
      );
      expect(notification?.title).toBe('0 datas encontradas no documento');
      expect(notification?.metadata.datesCount).toBe(0);
    });

    describe('Translated notifications', () => {
      const notifyFor = async (
        language: 'pt-BR' | 'en',
        datesCount: number,
      ) => {
        const organization = await createOrganization({
          data: { name: generateUniqueOrgName() },
        });
        const user = await createUser({
          data: { email: generateUniqueEmail('creator'), language },
        });
        await createOrganizationMember({
          data: {
            organizationId: organization.id,
            userId: user.id,
            isActive: true,
            joinedAt: new Date(),
          },
        });
        const document = await documentModel.create({
          organizationId: organization.id,
          name: 'Contract',
          description: 'd',
          createdByUserId: user.id,
        });
        const result = await notifyDatesSuggestedUseCase.execute({
          organizationId: organization.id,
          documentId: document.id,
          documentVersionId: randomUUID(),
          datesCount,
        });
        return notificationModel.findByPk(result.notificationId!);
      };

      it('stores English singular for an en recipient with one date', async () => {
        const n = await notifyFor('en', 1);
        expect(n?.title).toBe('1 date found in the document');
        expect(n?.description).toContain('1 important date in the document');
        expect(n?.messageKey).toBe('notifications.datesSuggested');
        expect(n?.messageParams).toEqual({
          count: 1,
          documentName: 'Contract',
        });
      });

      it('stores English plural for an en recipient with three dates', async () => {
        const n = await notifyFor('en', 3);
        expect(n?.title).toBe('3 dates found in the document');
        expect(n?.description).toContain('3 important dates in the document');
      });

      it('stores Portuguese singular and plural for a pt-BR recipient', async () => {
        const one = await notifyFor('pt-BR', 1);
        expect(one?.title).toBe('1 data encontrada no documento');
        expect(one?.description).toContain('1 data importante no documento');
        expect(one?.messageKey).toBe('notifications.datesSuggested');
        const three = await notifyFor('pt-BR', 3);
        expect(three?.title).toBe('3 datas encontradas no documento');
        expect(three?.description).toContain('3 datas importantes');
      });
    });
  });
});
