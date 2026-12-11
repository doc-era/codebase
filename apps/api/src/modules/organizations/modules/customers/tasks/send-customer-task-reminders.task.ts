import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import Customer from '../../../../../database/models/customer.model';
import CustomerAccount from '../../../../../database/models/customer-account.model';
import CustomerSettings from '../../../../../database/models/customer-settings.model';
import CustomerTask, {
  CustomerTaskRecurrence,
  CustomerTaskStatus,
} from '../../../../../database/models/customer-task.model';
import CustomerTaskReminderSent, {
  CustomerTaskReminderKind,
} from '../../../../../database/models/customer-task-reminder-sent.model';
import Organization from '../../../../../database/models/organization.model';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import {
  addDays,
  formatCalendarDay,
} from '../../../../../shared/utils/calendar-date';
import { MessageKey } from '@doc-era/i18n';
import { PortalTaskReminderEmailUseCase } from '../../../../email/emails/portalTaskReminder.useCase';
import { buildPortalUrl } from '../../../../portal/portal-url';
import { CheckCustomerProductActiveUseCase } from '../useCases/check-customer-product-active.useCase';
import { daysUntil, todayForTasks } from '../services/task-dates';
import { createNextTaskIfRepeating } from '../useCases/portal/tasks/customer-task.shared';

const PAGE_SIZE = 200;

/** Days left until the due date → reminder kind and how the email says it. */
const REMINDERS: Record<
  number,
  { kind: CustomerTaskReminderKind; labelKey: MessageKey }
> = {
  3: {
    kind: CustomerTaskReminderKind.DAYS_3,
    labelKey: 'emails.portal.taskReminder.due.days3',
  },
  1: {
    kind: CustomerTaskReminderKind.DAYS_1,
    labelKey: 'emails.portal.taskReminder.due.tomorrow',
  },
  0: {
    kind: CustomerTaskReminderKind.DUE_DAY,
    labelKey: 'emails.portal.taskReminder.due.today',
  },
};
const REMINDER_OFFSETS = Object.keys(REMINDERS).map(Number);

type Recipient = {
  email: string;
  organizationName: string;
  slug: string;
  customerName: string;
};

const isUniqueViolation = (error: any) =>
  error?.name === 'SequelizeUniqueConstraintError' ||
  error?.parent?.code === '23505';

/**
 * Daily (08:00 São Paulo): rolls overdue repeating tasks forward and emails
 * clients a reminder 3 days before, 1 day before and on the due day.
 *
 * "Today" is the São Paulo day. Each (task, kind) reminder is sent at most
 * once: the `customer_task_reminders_sent` row is inserted in the same
 * transaction as the send, so a rerun, a retry or an overlapping run skips
 * it (UNIQUE (customer_task_id, kind)), and a failed send leaves no row and
 * is retried. One task's failure is logged and skipped; the run then fails
 * so the consumer retries it (and finally dead-letters it).
 */
@Injectable()
export class SendCustomerTaskRemindersTask {
  private readonly logger = new Logger(SendCustomerTaskRemindersTask.name);

  constructor(
    @InjectModel(CustomerTask)
    private readonly taskModel: typeof CustomerTask,
    @InjectModel(CustomerTaskReminderSent)
    private readonly reminderSentModel: typeof CustomerTaskReminderSent,
    @InjectModel(CustomerSettings)
    private readonly settingsModel: typeof CustomerSettings,
    @InjectModel(CustomerAccount)
    private readonly accountModel: typeof CustomerAccount,
    private readonly sequelize: Sequelize,
    private readonly reminderEmail: PortalTaskReminderEmailUseCase,
    private readonly checkProductActive: CheckCustomerProductActiveUseCase,
    private readonly i18n: I18nService,
  ) {}

  async handleCron(
    now: Date = new Date(),
  ): Promise<{ sent: number; rolled: number }> {
    const today = todayForTasks(now);
    this.logger.log(`Starting customer task reminders for ${today}`);

    const roll = await this.rollOverdueRepeatingTasks(today);
    const remind = await this.sendReminders(today);

    const failed = roll.failed + remind.failed;
    this.logger.log(
      `Customer task reminders completed: ${remind.sent} sent, ${remind.skipped} skipped, ${roll.rolled} rolled, ${failed} failed`,
    );
    if (failed > 0) {
      throw new Error(`${failed} customer task reminders failed`);
    }
    return { sent: remind.sent, rolled: roll.rolled };
  }

  /**
   * Open repeating tasks past their due date that have no next task yet get
   * one, so the series goes on whether or not the client completes the old
   * one (which stays open and overdue). No catch-up loop: the scan is a
   * keyset over task ids, so a successor created in this run is rolled again
   * in the same run only when it is still overdue and its id sorts after the
   * cursor; otherwise the next day's run rolls it. Either way each step is
   * locked and self-guarded (createNextTaskIfRepeating), so a series never
   * gets two next tasks.
   */
  private async rollOverdueRepeatingTasks(today: string) {
    let rolled = 0;
    let failed = 0;
    let afterId: string | null = null;

    for (;;) {
      const page: CustomerTask[] = await this.taskModel.findAll({
        where: {
          status: CustomerTaskStatus.OPEN,
          recurrence: { [Op.ne]: CustomerTaskRecurrence.NONE },
          dueDate: { [Op.lt]: today },
          nextTaskId: null,
          ...(afterId ? { id: { [Op.gt]: afterId } } : {}),
        },
        include: [
          {
            model: Customer,
            required: true,
            attributes: [],
            where: { deletedAt: null },
          },
        ],
        attributes: ['id', 'organizationId', 'customerId'],
        order: [['id', 'ASC']],
        limit: PAGE_SIZE,
      });
      if (page.length === 0) break;
      afterId = page[page.length - 1].id;

      for (const candidate of page) {
        try {
          const next = await this.sequelize.transaction(async (transaction) => {
            // Re-read locked: it may have been completed or cancelled since.
            const task = await this.taskModel.findOne({
              where: {
                id: candidate.id,
                organizationId: candidate.organizationId,
                customerId: candidate.customerId,
              },
              transaction,
              lock: transaction.LOCK.UPDATE,
            });
            if (!task || task.status !== CustomerTaskStatus.OPEN) return null;
            return createNextTaskIfRepeating(task, transaction);
          });
          if (next) rolled++;
        } catch (error) {
          failed++;
          this.logger.error(
            `Failed to roll customer task ${candidate.id}: ${error.message}`,
            error.stack,
          );
        }
      }
      if (page.length < PAGE_SIZE) break;
    }
    return { rolled, failed };
  }

  private async sendReminders(today: string) {
    let sent = 0;
    let skipped = 0;
    let failed = 0;
    let afterId: string | null = null;
    const dueDates = REMINDER_OFFSETS.map((days) => addDays(today, days));

    for (;;) {
      const page: CustomerTask[] = await this.taskModel.findAll({
        where: {
          status: CustomerTaskStatus.OPEN,
          dueDate: { [Op.in]: dueDates },
          ...(afterId ? { id: { [Op.gt]: afterId } } : {}),
        },
        include: [
          {
            model: Organization,
            required: true,
            // Deactivated organizations get no reminders
            where: { isActive: true },
            attributes: ['id', 'name', 'slug'],
          },
          {
            model: Customer,
            required: true,
            // The portal login rejects inactive clients
            where: { deletedAt: null, isActive: true },
            attributes: ['id', 'name'],
          },
        ],
        order: [['id', 'ASC']],
        limit: PAGE_SIZE,
      });
      if (page.length === 0) break;
      afterId = page[page.length - 1].id;

      const recipients = await this.recipientsOf(page);
      for (const task of page) {
        const recipient = recipients.get(task.id);
        if (!recipient) {
          skipped++;
          continue;
        }
        const result = await this.remind(task, recipient, today);
        if (result === 'sent') sent++;
        else if (result === 'skipped') skipped++;
        else failed++;
      }
      if (page.length < PAGE_SIZE) break;
    }
    return { sent, skipped, failed };
  }

  /**
   * Task id → recipient, for clients who can open the portal: active account,
   * portal and client folders on, Clientes product active.
   */
  private async recipientsOf(
    tasks: CustomerTask[],
  ): Promise<Map<string, Recipient>> {
    const organizationIds = [...new Set(tasks.map((t) => t.organizationId))];
    const customerIds = [...new Set(tasks.map((t) => t.customerId))];
    const [settings, accounts] = await Promise.all([
      this.settingsModel.findAll({
        where: {
          organizationId: organizationIds,
          portalEnabled: true,
          clientFoldersEnabled: true,
        },
        attributes: ['organizationId'],
      }),
      this.accountModel.findAll({
        where: {
          organizationId: organizationIds,
          customerId: customerIds,
          status: 'active',
        },
        attributes: ['organizationId', 'customerId', 'email'],
      }),
    ]);
    const portalOn = new Set<string>();
    for (const s of settings) {
      if (
        await this.checkProductActive.execute({
          organizationId: s.organizationId,
        })
      ) {
        portalOn.add(s.organizationId);
      }
    }
    const emailOf = new Map(
      accounts.map((a) => [`${a.organizationId}:${a.customerId}`, a.email]),
    );

    const recipients = new Map<string, Recipient>();
    for (const task of tasks) {
      const email = emailOf.get(`${task.organizationId}:${task.customerId}`);
      if (!email || !portalOn.has(task.organizationId)) continue;
      recipients.set(task.id, {
        email,
        organizationName: task.organization.name,
        slug: task.organization.slug,
        customerName: task.customer.name,
      });
    }
    return recipients;
  }

  /** Records and sends one reminder, atomically. */
  private async remind(
    task: CustomerTask,
    recipient: Recipient,
    today: string,
  ): Promise<'sent' | 'skipped' | 'failed'> {
    const reminder = REMINDERS[daysUntil(task.dueDate, today)];
    if (!reminder) return 'skipped';

    const transaction = await this.sequelize.transaction();
    try {
      // Re-check under lock: it may have been closed since the page was read
      const current = await this.taskModel.findOne({
        where: {
          id: task.id,
          organizationId: task.organizationId,
          customerId: task.customerId,
          status: CustomerTaskStatus.OPEN,
          dueDate: task.dueDate,
        },
        attributes: ['id'],
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!current) {
        await transaction.rollback();
        return 'skipped';
      }
      await this.reminderSentModel.create(
        { customerTaskId: task.id, kind: reminder.kind, sentAt: new Date() },
        { transaction },
      );
      // Resolved at send time: a language the client picked since the task was
      // created applies to this reminder
      const locale = await this.i18n.localeForCustomer(
        task.customerId,
        transaction,
      );
      const dueLabel = this.i18n.t(locale, reminder.labelKey);
      await this.reminderEmail.execute({
        to: recipient.email,
        subject: this.i18n.t(locale, 'emails.portal.taskReminder.subject', {
          organizationName: recipient.organizationName,
          title: task.title,
          dueLabel,
        }),
        locale,
        data: {
          organizationName: recipient.organizationName,
          customerName: recipient.customerName,
          title: task.title,
          description: task.description,
          dueDate: formatCalendarDay(task.dueDate, locale),
          dueLabel,
          portalLink: buildPortalUrl(recipient.slug, '/tarefas'),
        },
      });
      await transaction.commit();
      return 'sent';
    } catch (error) {
      await transaction.rollback();
      if (isUniqueViolation(error)) {
        // Already sent (an earlier or overlapping run)
        return 'skipped';
      }
      this.logger.error(
        `Failed to send ${reminder.kind} reminder for customer task ${task.id}: ${error.message}`,
        error.stack,
      );
      return 'failed';
    }
  }
}
