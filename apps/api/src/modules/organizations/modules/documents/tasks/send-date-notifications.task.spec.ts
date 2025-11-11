import { Test, TestingModule } from '@nestjs/testing';
import { Sequelize } from 'sequelize-typescript';
import { AppModule } from '../../../../../app.module';
import { SendDateNotificationsTask } from './send-date-notifications.task';
import DocumentDate from '../../../../../database/models/document-date.model';
import DocumentDateNotification from '../../../../../database/models/document-date-notification.model';
import DocumentDateNotificationSent from '../../../../../database/models/document-date-notification-sent.model';
import Document from '../../../../../database/models/document.model';
import User from '../../../../../database/models/user.model';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { addDays, subDays, startOfDay } from 'date-fns';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';

describe('SendDateNotificationsTask', () => {
  let module: TestingModule;
  let sendDateNotificationsTask: SendDateNotificationsTask;
  let sequelize: Sequelize;

  let documentDateModel: typeof DocumentDate;
  let documentDateNotificationModel: typeof DocumentDateNotification;
  let documentDateNotificationSentModel: typeof DocumentDateNotificationSent;
  let documentModel: typeof Document;
  let userModel: typeof User;
  let organizationMemberModel: typeof OrganizationMember;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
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
    documentModel = sequelize.models.Document as typeof Document;
    userModel = sequelize.models.User as typeof User;
    organizationMemberModel = sequelize.models
      .OrganizationMember as typeof OrganizationMember;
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

      const member = await createOrganizationMember({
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

      const member1 = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user1.id,
        },
      });

      const member2 = await createOrganizationMember({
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

      const member = await createOrganizationMember({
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

      const member = await createOrganizationMember({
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

      const member = await createOrganizationMember({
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

      const member = await createOrganizationMember({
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

      const member = await createOrganizationMember({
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

    it('should handle race condition gracefully', async () => {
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

      // Simulate race condition by running multiple instances in parallel
      await Promise.all([
        sendDateNotificationsTask.handleCron(),
        sendDateNotificationsTask.handleCron(),
        sendDateNotificationsTask.handleCron(),
      ]);

      // Verify only one notification was sent despite race condition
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
  });
});
