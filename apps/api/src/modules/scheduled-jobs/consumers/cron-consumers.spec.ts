import { AdvisoryLockService } from '../../../shared/locks/advisory-lock.service';
import { WorkerScopedAdvisoryLockService } from '../../../../tests/mocks/workerScopedAdvisoryLock';
import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { ScheduledJobsModule } from '../scheduled-jobs.module';
import { CleanupTrashTask } from '../../organizations/modules/documents/tasks/cleanup-trash.task';
import { SendDateNotificationsTask } from '../../organizations/modules/documents/tasks/send-date-notifications.task';
import { SendSignatureRemindersTask } from '../../organizations/modules/document-signer/tasks/send-signature-reminders.task';
import { SendCustomerTaskRemindersTask } from '../../organizations/modules/customers/tasks/send-customer-task-reminders.task';
import { ReportStorageJob } from '../../storage/jobs/report-storage.job';
import { CleanupTrashConsumer } from './cleanup-trash.consumer';
import { ReportStorageConsumer } from './report-storage.consumer';
import { SendDateNotificationsConsumer } from './send-date-notifications.consumer';
import { SendSignatureRemindersConsumer } from './send-signature-reminders.consumer';
import { SendCustomerTaskRemindersConsumer } from './send-customer-task-reminders.consumer';
import { TriggerCleanupTrashPublisher } from '../publishers/trigger-cleanup-trash.publisher';
import { TriggerReportStoragePublisher } from '../publishers/trigger-report-storage.publisher';
import { TriggerSendDateNotificationsPublisher } from '../publishers/trigger-send-date-notifications.publisher';
import { TriggerSendSignatureRemindersPublisher } from '../publishers/trigger-send-signature-reminders.publisher';
import { TriggerSendCustomerTaskRemindersPublisher } from '../publishers/trigger-send-customer-task-reminders.publisher';
import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import { InMemoryBus } from '../../../../tests/helpers/in-memory-bus';
import { AuditModule } from '../../audit/audit.module';

const message = {
  triggeredAt: '2026-12-08T02:00:00.000Z',
  triggeredBy: 'eventbridge',
};

/**
 * EventBridge → POST /scheduled-jobs/* → publisher → RabbitMQ → consumer →
 * task. Compiles the real ScheduledJobsModule (with its real Storage and
 * Email modules), so a provider missing from it fails here instead of at
 * boot in production. The tasks themselves have their own specs.
 */
describe('Scheduled job consumers', () => {
  let module: TestingModule;
  const bus = new InMemoryBus();

  const jobs = [
    {
      name: 'cleanup-trash',
      publisher: TriggerCleanupTrashPublisher,
      consumer: CleanupTrashConsumer,
      handler: 'handleCleanupTrash',
      task: CleanupTrashTask,
      method: 'handleCron',
    },
    {
      name: 'send-date-notifications',
      publisher: TriggerSendDateNotificationsPublisher,
      consumer: SendDateNotificationsConsumer,
      handler: 'handleSendDateNotifications',
      task: SendDateNotificationsTask,
      method: 'handleCron',
    },
    {
      name: 'send-signature-reminders',
      publisher: TriggerSendSignatureRemindersPublisher,
      consumer: SendSignatureRemindersConsumer,
      handler: 'handleSendSignatureReminders',
      task: SendSignatureRemindersTask,
      method: 'handleCron',
    },
    {
      name: 'send-customer-task-reminders',
      publisher: TriggerSendCustomerTaskRemindersPublisher,
      consumer: SendCustomerTaskRemindersConsumer,
      handler: 'handleSendCustomerTaskReminders',
      task: SendCustomerTaskRemindersTask,
      method: 'handleCron',
    },
    {
      name: 'report-storage',
      publisher: TriggerReportStoragePublisher,
      consumer: ReportStorageConsumer,
      handler: 'handleReportStorage',
      task: ReportStorageJob,
      method: 'handleDailyStorageReport',
    },
  ] as const;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      // AuditModule is @Global in the app
      imports: [ScheduledJobsModule, AuditModule],
    })
      .overrideProvider(AmqpConnection)
      .useValue(bus.connection)
      .overrideProvider(AdvisoryLockService)
      .useClass(WorkerScopedAdvisoryLockService)
      .compile();

    bus.subscribe(
      module,
      jobs.map((job) => job.consumer),
    );
  });

  afterAll(async () => {
    await module.close();
  });

  describe.each(jobs)('$name', (job) => {
    it('the trigger publisher reaches the consumer, which runs the task once', async () => {
      const run = jest
        .spyOn(module.get<any>(job.task), job.method)
        .mockResolvedValue(undefined);

      await module.get<any>(job.publisher).execute({
        triggeredBy: 'eventbridge',
      });
      await bus.deliverAll();

      expect(run).toHaveBeenCalledTimes(1);
    });

    it('two overlapping runs (EventBridge firing twice, a retry over a slow run) execute the task once', async () => {
      let release!: () => void;
      const slow = new Promise<void>((resolve) => (release = resolve));
      const run = jest
        .spyOn(module.get<any>(job.task), job.method)
        .mockImplementation(() => slow);
      const consumer = module.get<any>(job.consumer);

      const first = consumer[job.handler](message);
      while (run.mock.calls.length === 0) {
        await new Promise((r) => setTimeout(r, 5));
      }
      // Holds the Postgres advisory lock until the first run finishes
      await consumer[job.handler](message);
      release();
      await first;

      expect(run).toHaveBeenCalledTimes(1);

      // Released afterwards: the next day's run goes ahead
      await consumer[job.handler](message);
      expect(run).toHaveBeenCalledTimes(2);
    });

    it('releases the lock when the task fails', async () => {
      const run = jest
        .spyOn(module.get<any>(job.task), job.method)
        .mockRejectedValueOnce(new Error('boom'))
        .mockResolvedValueOnce(undefined);
      const consumer = module.get<any>(job.consumer);

      await expect(consumer[job.handler](message)).rejects.toThrow('boom');
      await consumer[job.handler](message);

      expect(run).toHaveBeenCalledTimes(2);
    });

    it('rethrows a task failure so the message is retried, then dead-lettered', async () => {
      jest
        .spyOn(module.get<any>(job.task), job.method)
        .mockRejectedValue(new Error('database unavailable'));

      await expect(
        module.get<any>(job.consumer)[job.handler](message),
      ).rejects.toThrow('database unavailable');
    });
  });
});
