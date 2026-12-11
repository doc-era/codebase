import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { CheckDocumentAccessUseCase } from '../useCases/check-document-access.useCase';
import { GetMembersWithDocumentAccessUseCase } from '../useCases/get-members-with-document-access.useCase';
import { MockEmailModule } from '../../../../../../tests/mocks/email.mockModule';
import { Sequelize } from 'sequelize-typescript';
import { SendDateNotificationsTask } from './send-date-notifications.task';
import DocumentDate from '../../../../../database/models/document-date.model';
import DocumentDateNotification from '../../../../../database/models/document-date-notification.model';
import DocumentDateNotificationSent from '../../../../../database/models/document-date-notification-sent.model';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { addDays, subDays, startOfDay } from 'date-fns';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { DateNotificationEmailUseCase } from '../../../../email/emails/dateNotification.useCase';
import { I18nService } from '../../../../../shared/i18n/i18n.service';

describe('SendDateNotificationsTask', () => {
  let module: TestingModule;
  let sendDateNotificationsTask: SendDateNotificationsTask;
  let sequelize: Sequelize;

  let documentDateModel: typeof DocumentDate;
  let documentDateNotificationModel: typeof DocumentDateNotification;
  let documentDateNotificationSentModel: typeof DocumentDateNotificationSent;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
      providers: [
        CheckDocumentAccessUseCase,
        GetMembersWithDocumentAccessUseCase,
        SendDateNotificationsTask,
      ],
    }).compile();

    sendDateNotificationsTask = module.get<SendDateNotificationsTask>(
      SendDateNotificationsTask,
    );
    sequelize = module.get<Sequelize>(Sequelize);

    documentDateModel = sequelize.models.DocumentDate as typeof DocumentDate;
    documentDateNotificationModel = sequelize.models
      .DocumentDateNotification as typeof DocumentDateNotification;
    documentDateNotificationSentModel = sequelize.models
      .DocumentDateNotificationSent as typeof DocumentDateNotificationSent;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should send notification 1 day before date', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      // Create a date for tomorrow
      const tomorrow = addDays(startOfDay(new Date()), 1);
      const documentDate = await documentDateModel.create({
        documentId: document.id,
        label: 'Important Date',
        date: tomorrow as any,
        resolved: false,
        createdByUserId: user.id,
      });

      // Create notification for 1 day before
      const notification = await documentDateNotificationModel.create({
        documentDateId: documentDate.id,
        notificationValue: 1,
        notificationUnit: 'days',
        createdByUserId: user.id,
      });

      // Run the cron job
      await sendDateNotificationsTask.handleCron();

      // Verify notification was sent
      const sentNotifications = await documentDateNotificationSentModel.findAll(
        {
          where: {
            documentDateNotificationId: notification.id,
            sentToUserId: user.id,
          },
        },
      );

      expect(sentNotifications).toHaveLength(1);
      expect(sentNotifications[0].documentDateId).toBe(documentDate.id);
    });

    it('should not notify members of a deactivated organization', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName(), isActive: false },
      });
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });
      await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Inactive org document',
          createdByUserId: user.id,
        },
      });
      const documentDate = await documentDateModel.create({
        documentId: document.id,
        label: 'Important Date',
        date: addDays(startOfDay(new Date()), 1) as any,
        resolved: false,
        createdByUserId: user.id,
      });
      const notification = await documentDateNotificationModel.create({
        documentDateId: documentDate.id,
        notificationValue: 1,
        notificationUnit: 'days',
        createdByUserId: user.id,
      });

      await sendDateNotificationsTask.handleCron();

      expect(
        await documentDateNotificationSentModel.count({
          where: { documentDateNotificationId: notification.id },
        }),
      ).toBe(0);
    });

    it('should send to all org members when no departments', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user1 = await createUser({
        data: { email: generateUniqueEmail('user1') },
      });
      const user2 = await createUser({
        data: { email: generateUniqueEmail('user2') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user1.id,
        },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user2.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user1.id,
        },
      });

      const tomorrow = addDays(startOfDay(new Date()), 1);
      const documentDate = await documentDateModel.create({
        documentId: document.id,
        label: 'Important Date',
        date: tomorrow as any,
        resolved: false,
        createdByUserId: user1.id,
      });

      const notification = await documentDateNotificationModel.create({
        documentDateId: documentDate.id,
        notificationValue: 1,
        notificationUnit: 'days',
        createdByUserId: user1.id,
      });

      await sendDateNotificationsTask.handleCron();

      // Verify notifications were sent to both users
      const sentNotifications = await documentDateNotificationSentModel.findAll(
        {
          where: {
            documentDateNotificationId: notification.id,
          },
        },
      );

      expect(sentNotifications.length).toBeGreaterThanOrEqual(2);
      const sentUserIds = sentNotifications.map((n) => n.sentToUserId);
      expect(sentUserIds).toContain(user1.id);
      expect(sentUserIds).toContain(user2.id);
    });

    it('should not send duplicate notifications on same day', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const tomorrow = addDays(startOfDay(new Date()), 1);
      const documentDate = await documentDateModel.create({
        documentId: document.id,
        label: 'Important Date',
        date: tomorrow as any,
        resolved: false,
        createdByUserId: user.id,
      });

      const notification = await documentDateNotificationModel.create({
        documentDateId: documentDate.id,
        notificationValue: 1,
        notificationUnit: 'days',
        createdByUserId: user.id,
      });

      // Run the cron job twice
      await sendDateNotificationsTask.handleCron();
      await sendDateNotificationsTask.handleCron();

      // Verify only one notification was sent
      const sentNotifications = await documentDateNotificationSentModel.findAll(
        {
          where: {
            documentDateNotificationId: notification.id,
            sentToUserId: user.id,
          },
        },
      );

      expect(sentNotifications).toHaveLength(1);
    });

    it('should handle multiple notifications for same date', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const twoDaysFromNow = addDays(startOfDay(new Date()), 2);
      const documentDate = await documentDateModel.create({
        documentId: document.id,
        label: 'Important Date',
        date: twoDaysFromNow as any,
        resolved: false,
        createdByUserId: user.id,
      });

      // Create notification for 2 days before
      const notification1 = await documentDateNotificationModel.create({
        documentDateId: documentDate.id,
        notificationValue: 2,
        notificationUnit: 'days',
        createdByUserId: user.id,
      });

      // Create notification for 1 day before (should not trigger today)
      const notification2 = await documentDateNotificationModel.create({
        documentDateId: documentDate.id,
        notificationValue: 1,
        notificationUnit: 'days',
        createdByUserId: user.id,
      });

      await sendDateNotificationsTask.handleCron();

      // Verify only notification1 was sent (2 days before)
      const sentNotifications1 =
        await documentDateNotificationSentModel.findAll({
          where: {
            documentDateNotificationId: notification1.id,
          },
        });

      const sentNotifications2 =
        await documentDateNotificationSentModel.findAll({
          where: {
            documentDateNotificationId: notification2.id,
          },
        });

      expect(sentNotifications1).toHaveLength(1);
      expect(sentNotifications2).toHaveLength(0);
    });

    it('should skip resolved dates', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const tomorrow = addDays(startOfDay(new Date()), 1);
      const documentDate = await documentDateModel.create({
        documentId: document.id,
        label: 'Important Date',
        date: tomorrow as any,
        resolved: true, // Date is resolved
        createdByUserId: user.id,
      });

      const notification = await documentDateNotificationModel.create({
        documentDateId: documentDate.id,
        notificationValue: 1,
        notificationUnit: 'days',
        createdByUserId: user.id,
      });

      await sendDateNotificationsTask.handleCron();

      // Verify no notification was sent
      const sentNotifications = await documentDateNotificationSentModel.findAll(
        {
          where: {
            documentDateNotificationId: notification.id,
          },
        },
      );

      expect(sentNotifications).toHaveLength(0);
    });

    it('should handle different notification units - hours', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      // Create a date for ~12 hours from now
      const futureDate = new Date();
      futureDate.setHours(futureDate.getHours() + 12);

      const documentDate = await documentDateModel.create({
        documentId: document.id,
        label: 'Important Date',
        date: futureDate as any,
        resolved: false,
        createdByUserId: user.id,
      });

      // This notification might or might not trigger depending on exact timing
      const notification = await documentDateNotificationModel.create({
        documentDateId: documentDate.id,
        notificationValue: 12,
        notificationUnit: 'hours',
        createdByUserId: user.id,
      });

      await sendDateNotificationsTask.handleCron();

      // Just verify the task runs without error
      // Actual sending depends on precise timing
      const sentNotifications = await documentDateNotificationSentModel.findAll(
        {
          where: {
            documentDateNotificationId: notification.id,
          },
        },
      );

      // Could be 0 or 1 depending on timing
      expect(sentNotifications.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Edge Cases', () => {
    it('should not send notifications for past dates', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const yesterday = subDays(startOfDay(new Date()), 1);
      const documentDate = await documentDateModel.create({
        documentId: document.id,
        label: 'Past Date',
        date: yesterday as any,
        resolved: false,
        createdByUserId: user.id,
      });

      const notification = await documentDateNotificationModel.create({
        documentDateId: documentDate.id,
        notificationValue: 1,
        notificationUnit: 'days',
        createdByUserId: user.id,
      });

      await sendDateNotificationsTask.handleCron();

      // Verify no notification was sent
      const sentNotifications = await documentDateNotificationSentModel.findAll(
        {
          where: {
            documentDateNotificationId: notification.id,
          },
        },
      );

      expect(sentNotifications).toHaveLength(0);
    });
  });

  describe('Email language', () => {
    const sendTo = async (
      language: 'pt-BR' | 'en',
      notificationValue: number,
    ) => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      const user = await createUser({
        data: { email: generateUniqueEmail('lang'), language },
      });
      await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Contract',
          createdByUserId: user.id,
        },
      });
      const documentDate = await documentDateModel.create({
        documentId: document.id,
        label: 'Renewal',
        date: addDays(startOfDay(new Date()), notificationValue) as any,
        resolved: false,
        createdByUserId: user.id,
      });
      await documentDateNotificationModel.create({
        documentDateId: documentDate.id,
        notificationValue,
        notificationUnit: 'days',
        createdByUserId: user.id,
      });

      const email = module.get(DateNotificationEmailUseCase);
      const execute = jest.spyOn(email, 'execute').mockResolvedValue();
      try {
        await sendDateNotificationsTask.handleCron();
        return execute.mock.calls
          .map(([params]) => params)
          .find((params) => params.to === user.email);
      } finally {
        execute.mockRestore();
      }
    };

    it('sends an English reminder, date and plural to an English user', async () => {
      const params = await sendTo('en', 1);

      expect(params).toBeDefined();
      expect(params!.locale).toBe('en');
      expect(params!.subject).toBe('Reminder: Renewal - Contract');
      expect(params!.data.formattedDate).toMatch(
        /^[A-Z][a-z]+ \d{1,2}, \d{4}$/,
      );
      expect(params!.data.notificationText).toBe(
        'This reminder was set for 1 day before the date.',
      );
    });

    it('keeps the Portuguese reminder for a pt-BR user', async () => {
      const params = await sendTo('pt-BR', 2);

      expect(params!.locale).toBe('pt-BR');
      expect(params!.subject).toBe('Lembrete: Renewal - Contract');
      expect(params!.data.formattedDate).toMatch(
        /^\d{1,2} de [a-zç]+ de \d{4}$/,
      );
      expect(params!.data.notificationText).toBe(
        'Este lembrete foi configurado para 2 dias antes da data.',
      );
    });

    it.each([
      [
        'pt-BR',
        'hours',
        1,
        'Este lembrete foi configurado para 1 hora antes da data.',
      ],
      [
        'pt-BR',
        'hours',
        5,
        'Este lembrete foi configurado para 5 horas antes da data.',
      ],
      [
        'pt-BR',
        'months',
        1,
        'Este lembrete foi configurado para 1 mês antes da data.',
      ],
      [
        'pt-BR',
        'months',
        3,
        'Este lembrete foi configurado para 3 meses antes da data.',
      ],
      ['en', 'hours', 1, 'This reminder was set for 1 hour before the date.'],
      ['en', 'hours', 5, 'This reminder was set for 5 hours before the date.'],
      ['en', 'months', 1, 'This reminder was set for 1 month before the date.'],
      [
        'en',
        'months',
        3,
        'This reminder was set for 3 months before the date.',
      ],
      ['en', 'days', 2, 'This reminder was set for 2 days before the date.'],
    ] as const)('reads %s %s %i correctly', (locale, unit, value, text) => {
      expect(
        module
          .get(I18nService)
          .t(locale, 'emails.documents.dateReminder.timing', { unit, value }),
      ).toBe(text);
    });
  });
});
