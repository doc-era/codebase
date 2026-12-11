import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../../../tests/mocks/email.mockModule';
import { createCustomerTask } from '../../../../../../tests/factories/customerTask.factory';
import { createCustomerAccount } from '../../../../../../tests/factories/customerAccount.factory';
import { setupPortalOrg } from '../../../../../../tests/helpers/portal';
import CustomerAccount from '../../../../../database/models/customer-account.model';
import CustomerSettings from '../../../../../database/models/customer-settings.model';
import CustomerTask, {
  CustomerTaskAttributes,
  CustomerTaskRecurrence,
  CustomerTaskStatus,
} from '../../../../../database/models/customer-task.model';
import CustomerTaskReminderSent, {
  CustomerTaskReminderKind,
} from '../../../../../database/models/customer-task-reminder-sent.model';
import Organization from '../../../../../database/models/organization.model';
import { PortalTaskReminderEmailUseCase } from '../../../../email/emails/portalTaskReminder.useCase';
import { AuditService } from '../../../../audit/audit.service';
import { SecurityAlertService } from '../../../../audit/services/security-alert.service';
import { CreateNotificationUseCase } from '../../notifications/useCases/create-notification.useCase';
import { CompletePortalTaskUseCase } from '../../../../portal/tasks/complete-portal-task.useCase';
import Subscription from '../../../../../database/models/subscription.model';
import { SubscriptionStatus } from '../../../../../database/enums/SubscriptionStatus';
import { GetCurrentMemberUseCase } from '../useCases/get-current-member.useCase';
import { CheckDocumentAccessUseCase } from '../../documents/useCases/check-document-access.useCase';
import { CheckCustomerProductActiveUseCase } from '../useCases/check-customer-product-active.useCase';
import { ShareCustomerDocumentUseCase } from '../useCases/portal/share-customer-document.useCase';
import { UpdateCustomerTaskUseCase } from '../useCases/portal/tasks/update-customer-task.useCase';
import * as taskDates from '../services/task-dates';
import { SendCustomerTaskRemindersTask } from './send-customer-task-reminders.task';

/*
 * Every test runs on the São Paulo day 2026-12-10. The job sweeps the whole
 * (shared) test database, so assertions are scoped to each test's own
 * organization / recipient, never to the returned totals.
 *
 * Invariant for every other spec: never leave an open repeating task due
 * before 2026-12-10 with nextTaskId null, not even for a few awaits (create
 * series tail first with nextTaskId set, or use far-future dates). This job,
 * running in another worker, would roll it and break that spec.
 */
const NOW = new Date('2026-12-10T15:00:00Z');

describe('SendCustomerTaskRemindersTask', () => {
  let module: TestingModule;
  let job: SendCustomerTaskRemindersTask;
  let email: PortalTaskReminderEmailUseCase;
  let send: jest.SpyInstance;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
      providers: [
        SendCustomerTaskRemindersTask,
        CompletePortalTaskUseCase,
        CheckCustomerProductActiveUseCase,
        UpdateCustomerTaskUseCase,
        ShareCustomerDocumentUseCase,
        GetCurrentMemberUseCase,
        CheckDocumentAccessUseCase,
        CreateNotificationUseCase,
        AuditService,
        SecurityAlertService,
      ],
    }).compile();
    job = module.get(SendCustomerTaskRemindersTask);
    email = module.get(PortalTaskReminderEmailUseCase);
  });

  beforeEach(() => {
    send = jest.spyOn(email, 'execute');
  });
  afterEach(() => jest.restoreAllMocks());

  afterAll(async () => {
    await module.close();
  });

  /** Org with the portal on and a client with an active portal account. */
  const setup = async (
    opts: { account?: 'active' | 'invited' | 'disabled' | null } = {},
  ) => {
    const s = await setupPortalOrg();
    const status = opts.account === undefined ? 'active' : opts.account;
    const account = status
      ? await createCustomerAccount({
          organizationId: s.organization.id,
          customerId: s.customer.id,
          status,
        })
      : null;
    return {
      ...s,
      account,
      to: `cliente-${s.customer.id.slice(0, 8)}@example.com`,
    };
  };
  type Setup = Awaited<ReturnType<typeof setup>>;

  const mk = (s: Setup, data: Partial<CustomerTaskAttributes> = {}) =>
    createCustomerTask({
      organizationId: s.organization.id,
      customerId: s.customer.id,
      createdByMemberId: s.member.id,
      data,
    });

  const mailsTo = (to: string) =>
    send.mock.calls.map(([p]) => p).filter((p) => p.to === to);
  const remindersOf = (taskId: string) =>
    CustomerTaskReminderSent.findAll({ where: { customerTaskId: taskId } });

  describe('reminders', () => {
    it('sends days_3, days_1 and due_day for tasks due in 3, 1 and 0 days, none for 2', async () => {
      const s = await setup();
      const in3 = await mk(s, { title: 'Três', dueDate: '2026-12-13' });
      const in2 = await mk(s, { title: 'Dois', dueDate: '2026-12-12' });
      const in1 = await mk(s, { title: 'Um', dueDate: '2026-12-11' });
      const today = await mk(s, {
        title: 'Hoje',
        dueDate: '2026-12-10',
        description: 'Do mês',
      });
      const far = await mk(s, { title: 'Longe', dueDate: '2026-12-20' });

      await job.handleCron(NOW);

      const org = s.organization.name;
      const mails = mailsTo(s.to);
      expect(mails.map((m) => m.subject).sort()).toEqual(
        [
          `${org}: lembrete — Hoje vence hoje`,
          `${org}: lembrete — Três vence em 3 dias`,
          `${org}: lembrete — Um vence amanhã`,
        ].sort(),
      );
      expect(mails.find((m) => m.subject.includes('Hoje'))!.data).toEqual({
        organizationName: org,
        customerName: 'Cliente Teste',
        title: 'Hoje',
        description: 'Do mês',
        dueDate: '10/12/2026',
        dueLabel: 'hoje',
        portalLink: `https://${s.organization.slug}.${process.env.PORTAL_BASE_DOMAIN}/tarefas`,
      });

      const kinds = async (id: string) =>
        (await remindersOf(id)).map((r) => r.kind);
      expect(await kinds(in3.id)).toEqual([CustomerTaskReminderKind.DAYS_3]);
      expect(await kinds(in1.id)).toEqual([CustomerTaskReminderKind.DAYS_1]);
      expect(await kinds(today.id)).toEqual([CustomerTaskReminderKind.DUE_DAY]);
      expect(await kinds(in2.id)).toEqual([]);
      expect(await kinds(far.id)).toEqual([]);
    });

    it('sends the reminder in the language the customer has now, not when the task was created', async () => {
      const s = await setup();
      await s.organization.update({ defaultLanguage: 'en' });
      await s.customer.update({ language: 'pt-BR' });
      const task = await mk(s, { title: 'Extrato', dueDate: '2026-12-13' });
      // The customer switches to English in the portal after the task exists
      await s.customer.update({ language: 'en' });

      await job.handleCron(NOW);

      const [mail] = mailsTo(s.to);
      expect(mail).toMatchObject({
        locale: 'en',
        subject: `${s.organization.name}: reminder — Extrato is due in 3 days`,
        data: { dueLabel: 'in 3 days', dueDate: '12/13/2026' },
      });
      expect(await remindersOf(task.id)).toHaveLength(1);

      // Back to the organization default (English): the next one follows it
      await s.customer.update({ language: null });
      await task.update({ dueDate: '2026-12-11' });
      send.mockClear();
      await job.handleCron(NOW);
      expect(mailsTo(s.to)[0]).toMatchObject({
        locale: 'en',
        data: { dueLabel: 'tomorrow' },
      });
    });
    it('a rerun the same day sends nothing new; one reminder per kind as the days pass', async () => {
      const s = await setup();
      const task = await mk(s, { dueDate: '2026-12-13' });

      await job.handleCron(NOW);
      await job.handleCron(new Date('2026-12-10T22:00:00Z'));
      // 02:30 UTC on the 11th is still the 10th in São Paulo
      await job.handleCron(new Date('2026-12-11T02:30:00Z'));
      expect(mailsTo(s.to)).toHaveLength(1);

      await job.handleCron(new Date('2026-12-12T15:00:00Z')); // 1 day left
      await job.handleCron(new Date('2026-12-12T16:00:00Z'));
      await job.handleCron(new Date('2026-12-13T15:00:00Z')); // due today
      await job.handleCron(new Date('2026-12-13T23:59:00Z'));

      expect(mailsTo(s.to).map((m) => m.data.dueLabel)).toEqual([
        'em 3 dias',
        'amanhã',
        'hoje',
      ]);
      expect((await remindersOf(task.id)).map((r) => r.kind).sort()).toEqual(
        ['days_1', 'days_3', 'due_day'].sort(),
      );
    });

    it('uses the São Paulo day around midnight UTC', async () => {
      const s = await setup();
      const dueSaoPauloToday = await mk(s, { dueDate: '2026-12-10' });
      const dueUtcToday = await mk(s, { dueDate: '2026-12-11' });

      await job.handleCron(new Date('2026-12-11T02:30:00Z'));

      expect((await remindersOf(dueSaoPauloToday.id))[0]?.kind).toBe(
        CustomerTaskReminderKind.DUE_DAY,
      );
      expect((await remindersOf(dueUtcToday.id))[0]?.kind).toBe(
        CustomerTaskReminderKind.DAYS_1,
      );
      expect(mailsTo(s.to)).toHaveLength(2);
    });

    it('two overlapping runs send each reminder once', async () => {
      const s = await setup();
      await mk(s, { dueDate: '2026-12-11' });
      await mk(s, { dueDate: '2026-12-13' });

      await Promise.all([job.handleCron(NOW), job.handleCron(NOW)]);

      expect(mailsTo(s.to)).toHaveLength(2);
    });

    it('sends nothing without an active account, with the portal off, in an inactive org, for a deleted client, or for a closed task', async () => {
      const invited = await setup({ account: 'invited' });
      const disabled = await setup({ account: 'disabled' });
      const none = await setup({ account: null });
      const portalOff = await setup();
      await CustomerSettings.update(
        { portalEnabled: false },
        { where: { organizationId: portalOff.organization.id } },
      );
      const inactive = await setup();
      await Organization.update(
        { isActive: false },
        { where: { id: inactive.organization.id } },
      );
      const deleted = await setup();
      const closed = await setup();
      const inactiveClient = await setup();
      await inactiveClient.customer.update({ isActive: false });
      const foldersOff = await setup();
      await CustomerSettings.update(
        { clientFoldersEnabled: false },
        { where: { organizationId: foldersOff.organization.id } },
      );
      const productLapsed = await setup();
      await Subscription.update(
        { status: SubscriptionStatus.CANCELED },
        { where: { organizationId: productLapsed.organization.id } },
      );

      const tasks = [
        await mk(inactiveClient, { dueDate: '2026-12-10' }),
        await mk(foldersOff, { dueDate: '2026-12-10' }),
        await mk(productLapsed, { dueDate: '2026-12-10' }),
        await mk(invited, { dueDate: '2026-12-10' }),
        await mk(disabled, { dueDate: '2026-12-10' }),
        await mk(none, { dueDate: '2026-12-10' }),
        await mk(portalOff, { dueDate: '2026-12-10' }),
        await mk(inactive, { dueDate: '2026-12-10' }),
        await mk(deleted, { dueDate: '2026-12-10' }),
        await mk(closed, {
          dueDate: '2026-12-10',
          status: CustomerTaskStatus.DONE,
          completedAt: new Date(),
          completedByMemberId: closed.member.id,
        }),
        await mk(closed, {
          dueDate: '2026-12-11',
          status: CustomerTaskStatus.CANCELLED,
          cancelledAt: new Date(),
        }),
      ];
      await deleted.customer.update({ deletedAt: new Date() });

      await job.handleCron(NOW);

      for (const s of [
        invited,
        disabled,
        none,
        portalOff,
        inactive,
        deleted,
        closed,
        inactiveClient,
        foldersOff,
        productLapsed,
      ]) {
        expect(mailsTo(s.to)).toEqual([]);
      }
      for (const t of tasks) {
        expect(await remindersOf(t.id)).toEqual([]);
      }
    });

    it('re-arms the reminders when the due date moves', async () => {
      const s = await setup();
      const task = await mk(s, { dueDate: '2026-12-13' });
      await job.handleCron(NOW);
      expect(mailsTo(s.to)).toHaveLength(1);

      // The update use case validates against "today": pin it to the job's day
      jest.spyOn(taskDates, 'todayForTasks').mockReturnValue('2026-12-10');
      await module.get(UpdateCustomerTaskUseCase).execute({
        organizationId: s.organization.id,
        customerId: s.customer.id,
        taskId: task.id,
        userId: s.user.id,
        dueDate: '2026-12-20',
      });
      expect(await remindersOf(task.id)).toEqual([]);
      jest.spyOn(taskDates, 'todayForTasks').mockRestore();

      await job.handleCron(new Date('2026-12-17T15:00:00Z'));
      expect(mailsTo(s.to)).toHaveLength(2);
      expect(mailsTo(s.to)[1].data.dueDate).toBe('20/12/2026');
      expect((await remindersOf(task.id)).map((r) => r.kind)).toEqual([
        CustomerTaskReminderKind.DAYS_3,
      ]);
    });

    it('does not email a task completed after the page was fetched', async () => {
      const s = await setup();
      const task = await mk(s, { dueDate: '2026-12-10' });
      // Closed between the page query and the send: the page still has it open
      const realFindAll = CustomerTask.findAll.bind(CustomerTask);
      jest
        .spyOn(CustomerTask, 'findAll')
        .mockImplementation(async (...args) => {
          const rows = await (realFindAll as any)(...args);
          if (
            Array.isArray(rows) &&
            rows.some((r: CustomerTask) => r.id === task.id)
          ) {
            await CustomerTask.update(
              {
                status: CustomerTaskStatus.DONE,
                completedAt: new Date(),
                completedByMemberId: s.member.id,
              },
              { where: { id: task.id } },
            );
          }
          return rows;
        });

      await job.handleCron(NOW);

      expect(mailsTo(s.to)).toEqual([]);
      expect(await remindersOf(task.id)).toEqual([]);
    });

    it('a failed email is not recorded, does not stop the others, fails the run and is retried', async () => {
      const failing = await setup();
      const ok = await setup();
      const failingTask = await mk(failing, { dueDate: '2026-12-11' });
      const okTask = await mk(ok, { dueDate: '2026-12-11' });
      send.mockImplementation(async (p) => {
        if (p.to === failing.to) throw new Error('SES down');
      });

      await expect(job.handleCron(NOW)).rejects.toThrow(
        /customer task reminders failed/,
      );
      expect(await remindersOf(failingTask.id)).toEqual([]);
      expect(await remindersOf(okTask.id)).toHaveLength(1);

      send.mockReset();
      send.mockResolvedValue(undefined);
      await job.handleCron(NOW);
      expect(mailsTo(failing.to)).toHaveLength(1);
      expect(mailsTo(ok.to)).toHaveLength(0);
      expect(await remindersOf(failingTask.id)).toHaveLength(1);
    });
  });

  describe('repeating tasks', () => {
    const seriesOf = (task: CustomerTask) =>
      CustomerTask.findAll({
        where: { seriesId: task.seriesId },
        order: [['dueDate', 'ASC']],
      });

    it('rolls an overdue open repeating task forward once, keeping it open', async () => {
      const s = await setup();
      const task = await mk(s, {
        dueDate: '2026-12-05',
        recurrence: CustomerTaskRecurrence.MONTHLY,
      });

      await job.handleCron(NOW);
      await job.handleCron(NOW);
      await job.handleCron(new Date('2026-12-20T15:00:00Z'));

      const series = await seriesOf(task);
      expect(series).toHaveLength(2);
      expect(series[0]).toMatchObject({
        id: task.id,
        status: CustomerTaskStatus.OPEN,
        nextTaskId: series[1].id,
      });
      expect(series[1]).toMatchObject({
        dueDate: '2027-01-05',
        status: CustomerTaskStatus.OPEN,
        recurrence: CustomerTaskRecurrence.MONTHLY,
        nextTaskId: null,
      });
    });

    it('does not roll one-off, closed, not yet overdue, or deleted-client tasks', async () => {
      const s = await setup();
      const deleted = await setup();
      const tasks = [
        await mk(s, { dueDate: '2026-12-05' }),
        await mk(s, {
          dueDate: '2026-12-05',
          recurrence: CustomerTaskRecurrence.MONTHLY,
          status: CustomerTaskStatus.CANCELLED,
          cancelledAt: new Date(),
        }),
        await mk(s, {
          dueDate: '2026-12-10',
          recurrence: CustomerTaskRecurrence.MONTHLY,
        }),
        await mk(deleted, {
          dueDate: '2026-12-05',
          recurrence: CustomerTaskRecurrence.MONTHLY,
        }),
      ];
      await deleted.customer.update({ deletedAt: new Date() });

      await job.handleCron(NOW);

      for (const t of tasks) {
        expect(await seriesOf(t)).toHaveLength(1);
      }
    });

    it("the client's completion and the job make one next task, in either order", async () => {
      const s = await setup();
      const complete = module.get(CompletePortalTaskUseCase);
      const session = {
        accountId: (s.account as CustomerAccount).id,
        organizationId: s.organization.id,
        customerId: s.customer.id,
      };

      // Completed by the client, then the job runs
      const first = await mk(s, {
        dueDate: '2026-12-08',
        recurrence: CustomerTaskRecurrence.MONTHLY,
      });
      await complete.execute({ session, taskId: first.id });
      await job.handleCron(NOW);
      expect(await seriesOf(first)).toHaveLength(2);

      // Rolled by the job, then the client completes the overdue one
      const second = await mk(s, {
        dueDate: '2026-12-07',
        recurrence: CustomerTaskRecurrence.MONTHLY,
      });
      await job.handleCron(NOW);
      await complete.execute({ session, taskId: second.id });
      await job.handleCron(NOW);
      const series = await seriesOf(second);
      expect(series).toHaveLength(2);
      expect(series[0].status).toBe(CustomerTaskStatus.DONE);
      expect(series[1].status).toBe(CustomerTaskStatus.OPEN);
    });
  });
});
