import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { subHours, subDays, subMonths, startOfDay, endOfDay } from 'date-fns';
import DocumentDate from '../../../../../database/models/document-date.model';
import DocumentDateNotification from '../../../../../database/models/document-date-notification.model';
import DocumentDateNotificationSent from '../../../../../database/models/document-date-notification-sent.model';
import Document from '../../../../../database/models/document.model';
import User from '../../../../../database/models/user.model';
import Organization from '../../../../../database/models/organization.model';
import { GetMembersWithDocumentAccessUseCase } from '../useCases/get-members-with-document-access.useCase';
import { DateNotificationEmailUseCase } from '../../../../email/emails/dateNotification.useCase';
import { ConfigService } from '@nestjs/config';
import { Sequelize } from 'sequelize-typescript';
import { formatDate } from '@doc-era/i18n/format';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import OrganizationMember from '../../../../../database/models/organization-member.model';

@Injectable()
export class SendDateNotificationsTask {
  private readonly logger = new Logger(SendDateNotificationsTask.name);

  constructor(
    @InjectModel(DocumentDate)
    private readonly documentDateModel: typeof DocumentDate,
    @InjectModel(DocumentDateNotification)
    private readonly documentDateNotificationModel: typeof DocumentDateNotification,
    @InjectModel(DocumentDateNotificationSent)
    private readonly documentDateNotificationSentModel: typeof DocumentDateNotificationSent,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(User)
    private readonly userModel: typeof User,
    private readonly sequelize: Sequelize,
    private readonly getMembersWithDocumentAccessUseCase: GetMembersWithDocumentAccessUseCase,
    private readonly dateNotificationEmailUseCase: DateNotificationEmailUseCase,
    private readonly configService: ConfigService,
    private readonly i18n: I18nService,
  ) {}

  // Triggered daily via EventBridge + RabbitMQ (see ScheduledJobsModule).
  async handleCron() {
    this.logger.log('Starting date notifications task');

    const now = new Date();
    const today = startOfDay(now);
    const endOfToday = endOfDay(now);

    try {
      // Find all unresolved dates with notifications
      const dates = await this.documentDateModel.findAll({
        where: {
          resolved: false,
          date: {
            [Op.gte]: today, // Only future or today dates
          },
        },
        include: [
          {
            model: DocumentDateNotification,
            as: 'notifications',
            required: true,
          },
          {
            model: Document,
            as: 'document',
            required: true,
            include: [
              {
                model: Organization,
                as: 'organization',
                required: true,
                // Deactivated organizations get no date notifications
                where: { isActive: true },
                attributes: ['id', 'name'],
              },
            ],
          },
        ],
      });

      this.logger.debug(`Found ${dates.length} dates with notifications`);

      let totalProcessed = 0;
      let totalSent = 0;
      let totalSkipped = 0;
      let totalFailed = 0;

      // Process each date
      for (const date of dates) {
        for (const notification of date.notifications) {
          try {
            // Calculate when notification should be sent
            const notificationDate = this.calculateNotificationDate(
              date.date,
              notification.notificationValue,
              notification.notificationUnit,
            );

            // Check if notification should be sent today
            if (notificationDate >= today && notificationDate <= endOfToday) {
              this.logger.debug(
                `Processing notification ${notification.id} for date ${date.id}`,
              );

              const result = await this.processNotification(date, notification);

              totalProcessed++;
              totalSent += result.sent;
              totalSkipped += result.skipped;
              totalFailed += result.failed;
            }
          } catch (error) {
            this.logger.error(
              `Error processing notification ${notification.id}: ${error.message}`,
            );
            totalFailed++;
          }
        }
      }

      this.logger.log(
        `Date notifications task completed: ${totalProcessed} processed, ${totalSent} sent, ${totalSkipped} skipped, ${totalFailed} failed`,
      );
    } catch (error) {
      this.logger.error(`Error in date notifications task: ${error.message}`);
    }
  }

  private calculateNotificationDate(
    targetDate: Date,
    notificationValue: number,
    notificationUnit: 'hours' | 'days' | 'months',
  ): Date {
    const date = new Date(targetDate);

    switch (notificationUnit) {
      case 'hours':
        return subHours(date, notificationValue);
      case 'days':
        return subDays(date, notificationValue);
      case 'months':
        return subMonths(date, notificationValue);
      default:
        return date;
    }
  }

  private async processNotification(
    date: DocumentDate,
    notification: DocumentDateNotification,
  ): Promise<{ sent: number; skipped: number; failed: number }> {
    let sent = 0;
    let skipped = 0;
    let failed = 0;

    try {
      // Get members with access to the document
      const accessResult =
        await this.getMembersWithDocumentAccessUseCase.execute({
          documentId: date.documentId,
          organizationId: date.document.organizationId,
        });

      this.logger.debug(
        `Found ${accessResult.membersWithAccess} members with access to document ${date.documentId}`,
      );

      // Get user details for all members
      const users = await this.userModel.findAll({
        include: [
          {
            model: OrganizationMember,
            as: 'organizationMembers',
            where: {
              id: { [Op.in]: accessResult.memberIds },
            },
            required: true,
          },
        ],
      });

      // Who already got this notification today, in one query
      const sentToday = users.length
        ? await this.documentDateNotificationSentModel.findAll({
            where: {
              documentDateNotificationId: notification.id,
              sentToUserId: { [Op.in]: users.map((u) => u.id) },
              sentAt: {
                [Op.gte]: startOfDay(new Date()),
                [Op.lte]: endOfDay(new Date()),
              },
            },
            attributes: ['sentToUserId'],
          })
        : [];
      const alreadySentTo = new Set(sentToday.map((s) => s.sentToUserId));

      // Send email to each user
      for (const user of users) {
        try {
          if (alreadySentTo.has(user.id)) {
            skipped++;
            this.logger.debug(
              `Skipped duplicate notification for user ${user.id} and date ${date.id} (already sent today)`,
            );
            continue;
          }

          // Try to insert into DocumentDateNotificationSent
          // This will fail if already sent today due to unique constraint (multi-instance protection)
          const transaction = await this.sequelize.transaction();

          try {
            await this.documentDateNotificationSentModel.create(
              {
                documentDateNotificationId: notification.id,
                documentDateId: date.id,
                sentToUserId: user.id,
                sentAt: new Date(),
              },
              { transaction },
            );

            // If insert succeeded, send email
            await this.sendNotificationEmail(user, date, notification);

            await transaction.commit();
            sent++;

            this.logger.debug(
              `Sent notification to user ${user.id} for date ${date.id}`,
            );
          } catch (error) {
            await transaction.rollback();

            // Check if it's a unique constraint error
            if (
              error.name === 'SequelizeUniqueConstraintError' ||
              error.parent?.code === '23505' // PostgreSQL unique violation
            ) {
              // Another instance already sent it, skip silently
              skipped++;
              this.logger.debug(
                `Skipped duplicate notification for user ${user.id} and date ${date.id} (race condition detected)`,
              );
            } else {
              // Other error, log and count as failed
              this.logger.error(
                `Failed to send notification to user ${user.id}: ${error.message}`,
              );
              failed++;
            }
          }
        } catch (error) {
          this.logger.error(
            `Error processing user ${user.id}: ${error.message}`,
          );
          failed++;
        }
      }
    } catch (error) {
      this.logger.error(`Error getting members with access: ${error.message}`);
      failed++;
    }

    return { sent, skipped, failed };
  }

  private async sendNotificationEmail(
    user: User,
    date: DocumentDate,
    notification: DocumentDateNotification,
  ): Promise<void> {
    const userName =
      [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email;

    // The reminder goes out in the recipient's language
    const locale = await this.i18n.localeForUser(user.id);

    const notificationText = this.i18n.t(
      locale,
      'emails.documents.dateReminder.timing',
      {
        value: notification.notificationValue,
        unit: notification.notificationUnit,
      },
    );

    const frontendUrl = this.configService.getOrThrow<string>('FRONTEND_URL');
    const documentLink = `${frontendUrl}/dashboard/${date.document.organizationId}/documents?selected=${date.documentId}`;

    // The important date is a calendar day (DATEONLY): read as UTC midnight and
    // formatted in UTC so it never shifts with a time zone.
    const formattedDate = formatDate(new Date(date.date), locale, {
      dateStyle: 'long',
      timeZone: 'UTC',
    });

    const subject = this.i18n.t(
      locale,
      'emails.documents.dateReminder.subject',
      {
        label: date.label,
        documentName: date.document.name,
      },
    );

    await this.dateNotificationEmailUseCase.execute({
      to: user.email,
      subject,
      locale,
      data: {
        userName,
        documentName: date.document.name,
        dateLabel: date.label,
        formattedDate,
        notificationText,
        documentLink,
      },
    });
  }
}
