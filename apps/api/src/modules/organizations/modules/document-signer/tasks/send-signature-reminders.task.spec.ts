import { createUser } from '../../../../../../tests/factories/user.factory';
import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../../../tests/mocks/email.mockModule';
import {
  createExternalSigner,
  createSignatureRequestScenario,
} from '../../../../../../tests/helpers/signature-request';
import { SignatureReminderEmailUseCase } from '../../../../email/emails/signatureReminder.useCase';
import {
  SignatureFlowType,
  SignatureRequest,
  SignatureRequestStatus,
} from '../../../../../database/models/signature-request.model';
import { SignerStatus } from '../../../../../database/models/signature-request-signer.model';
import { SignatureReminderSent } from '../../../../../database/models/signature-reminder-sent.model';
import Document from '../../../../../database/models/document.model';
import Organization from '../../../../../database/models/organization.model';
import { SendSignatureRemindersConsumer } from '../../../../scheduled-jobs/consumers/send-signature-reminders.consumer';
import { SendSignatureRemindersTask } from './send-signature-reminders.task';
import {
  createClientSigner,
  portalUrl,
} from '../../../../../../tests/helpers/portal-signer';

/** Fake only Date: pg and Sequelize still need real timers. */
const freezeTime = (iso: string) => {
  jest.useFakeTimers({
    doNotFake: [
      'hrtime',
      'nextTick',
      'performance',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'requestIdleCallback',
      'cancelIdleCallback',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
    ],
  });
  jest.setSystemTime(new Date(iso));
};

// The cron fires at 04:00 UTC (01:00 in São Paulo); the API runs in UTC.
const CRON_RUN = '2026-12-08T04:00:00.000Z';

/**
 * The task scans every organization's pending signers, so assertions only
 * look at the signers / emails this file created.
 */

describe('SendSignatureRemindersTask', () => {
  let module: TestingModule;
  let task: SendSignatureRemindersTask;
  let reminderEmail: jest.SpyInstance;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
      providers: [SendSignatureRemindersTask, SendSignatureRemindersConsumer],
    }).compile();

    task = module.get(SendSignatureRemindersTask);
  });

  afterAll(async () => {
    await module.close();
  });

  beforeEach(() => {
    freezeTime(CRON_RUN);
    // Spies are restored after each test (tests/jest/setupAfterEnv.ts)
    reminderEmail = jest
      .spyOn(module.get(SignatureReminderEmailUseCase), 'execute')
      .mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const remindedEmails = () =>
    reminderEmail.mock.calls.map(([params]) => params.to as string);

  const remindersFor = (signerId: string) =>
    SignatureReminderSent.count({
      where: { signatureRequestSignerId: signerId },
    });

  it('reminds a pending signer of an open request and records it', async () => {
    const request = await createSignatureRequestScenario({
      request: { status: SignatureRequestStatus.IN_PROGRESS },
    });
    const signer = await createExternalSigner(request, { name: 'Ana' });

    await task.handleCron();

    expect(remindedEmails()).toContain(signer.email);
    const [params] = reminderEmail.mock.calls.find(
      ([p]) => p.to === signer.email,
    );
    expect(params.subject).toContain('Lembrete');
    expect(params.data.signLink).toBe(
      `${process.env.FRONTEND_URL}/sign/${signer.accessToken}`,
    );
    expect(await remindersFor(signer.id)).toBe(1);
  });

  it('skips signers who already signed or declined', async () => {
    const request = await createSignatureRequestScenario();
    const signed = await createExternalSigner(request, {
      status: SignerStatus.SIGNED,
      signedAt: new Date(),
    });
    const declined = await createExternalSigner(request, {
      status: SignerStatus.DECLINED,
      declinedAt: new Date(),
    });

    await task.handleCron();

    expect(remindedEmails()).not.toContain(signed.email);
    expect(remindedEmails()).not.toContain(declined.email);
  });

  it.each([
    ['cancelled', { status: SignatureRequestStatus.CANCELLED }],
    ['expired', { status: SignatureRequestStatus.EXPIRED }],
    [
      'past its expiry date (status not yet updated)',
      { expiresAt: new Date('2026-12-08T03:59:59.000Z') },
    ],
  ])('skips requests that are %s', async (_label, requestData) => {
    const request = await createSignatureRequestScenario({
      request: requestData,
    });
    const signer = await createExternalSigner(request);

    await task.handleCron();

    expect(remindedEmails()).not.toContain(signer.email);
    expect(await remindersFor(signer.id)).toBe(0);
  });

  it('still reminds requests without an expiry date', async () => {
    const request = await createSignatureRequestScenario({
      request: { expiresAt: null },
    });
    const signer = await createExternalSigner(request);

    await task.handleCron();

    expect(remindedEmails()).toContain(signer.email);
  });

  it('skips requests whose document is in the trash', async () => {
    const request = await createSignatureRequestScenario();
    const signer = await createExternalSigner(request);
    await Document.update(
      { deletedAt: new Date() },
      { where: { id: request.documentId } },
    );

    await task.handleCron();

    expect(remindedEmails()).not.toContain(signer.email);
  });

  it('skips organizations that were deactivated (isActive = false)', async () => {
    const request = await createSignatureRequestScenario();
    const signer = await createExternalSigner(request);
    await Organization.update(
      { isActive: false },
      { where: { id: request.organizationId } },
    );

    await task.handleCron();

    expect(remindedEmails()).not.toContain(signer.email);
    expect(await remindersFor(signer.id)).toBe(0);
  });

  describe('once per day (UTC day of the run)', () => {
    it('skips a signer already reminded earlier the same day', async () => {
      const request = await createSignatureRequestScenario();
      const signer = await createExternalSigner(request);
      await SignatureReminderSent.create({
        signatureRequestSignerId: signer.id,
        sentAt: new Date('2026-12-08T00:00:00.000Z'),
      });

      await task.handleCron();

      expect(remindedEmails()).not.toContain(signer.email);
      expect(await remindersFor(signer.id)).toBe(1);
    });

    it('reminds again when the last reminder was the previous day', async () => {
      const request = await createSignatureRequestScenario();
      const signer = await createExternalSigner(request);
      await SignatureReminderSent.create({
        signatureRequestSignerId: signer.id,
        sentAt: new Date('2026-12-07T23:59:59.000Z'),
      });

      await task.handleCron();

      expect(remindedEmails()).toContain(signer.email);
      expect(await remindersFor(signer.id)).toBe(2);
    });

    it('a retried cron message on the same day sends nothing twice', async () => {
      const request = await createSignatureRequestScenario();
      const signer = await createExternalSigner(request);

      await task.handleCron();
      jest.setSystemTime(new Date('2026-12-08T04:05:00.000Z'));
      await module
        .get(SendSignatureRemindersConsumer)
        .handleSendSignatureReminders({
          triggeredAt: new Date().toISOString(),
          triggeredBy: 'eventbridge',
        });

      expect(remindedEmails().filter((e) => e === signer.email)).toHaveLength(
        1,
      );
      expect(await remindersFor(signer.id)).toBe(1);
    });
  });

  it('a failing email does not stop the others and is retried on the next run', async () => {
    const request = await createSignatureRequestScenario();
    const failing = await createExternalSigner(request);
    const ok = await createExternalSigner(request);
    reminderEmail.mockImplementation(async (params) => {
      if (params.to === failing.email) throw new Error('SES throttled');
    });

    await expect(task.handleCron()).resolves.toBeUndefined();

    expect(remindedEmails()).toEqual(
      expect.arrayContaining([failing.email, ok.email]),
    );
    expect(await remindersFor(ok.id)).toBe(1);
    // Not recorded, so tomorrow's run tries again
    expect(await remindersFor(failing.id)).toBe(0);
  });

  describe('sequential flow', () => {
    const createSequential = async () => {
      const request = await createSignatureRequestScenario({
        request: {
          flowType: SignatureFlowType.SEQUENTIAL,
          status: SignatureRequestStatus.IN_PROGRESS,
        },
      });
      return request as SignatureRequest;
    };

    it('reminds only the signer whose turn it is, not the ones still waiting', async () => {
      const request = await createSequential();
      const first = await createExternalSigner(request, {
        order: 0,
        notifiedAt: new Date(),
      });
      const second = await createExternalSigner(request, { order: 1 });
      const third = await createExternalSigner(request, { order: 2 });

      await task.handleCron();

      expect(remindedEmails()).toContain(first.email);
      // Not invited yet: signing would fail with "Não é sua vez de assinar"
      expect(remindedEmails()).not.toContain(second.email);
      expect(remindedEmails()).not.toContain(third.email);
    });

    it('moves on to the next signer once the previous ones signed', async () => {
      const request = await createSequential();
      await createExternalSigner(request, {
        order: 0,
        status: SignerStatus.SIGNED,
        signedAt: new Date(),
      });
      const second = await createExternalSigner(request, {
        order: 1,
        notifiedAt: new Date(),
      });
      const third = await createExternalSigner(request, { order: 2 });

      await task.handleCron();

      expect(remindedEmails()).toContain(second.email);
      expect(remindedEmails()).not.toContain(third.email);
    });

    it('reminds nobody after an earlier signer declined (the flow cannot continue)', async () => {
      const request = await createSequential();
      await createExternalSigner(request, {
        order: 0,
        status: SignerStatus.DECLINED,
        declinedAt: new Date(),
      });
      const second = await createExternalSigner(request, { order: 1 });

      await task.handleCron();

      expect(remindedEmails()).not.toContain(second.email);
    });
  });

  it('reminds a client with an active portal account through the portal, others by token link', async () => {
    const request = await createSignatureRequestScenario({
      request: { status: SignatureRequestStatus.IN_PROGRESS },
    });
    const { signer: client, slug } = await createClientSigner(request);
    const other = await createClientSigner(request, {
      accountStatus: 'invited',
    });

    await task.handleCron();

    const linkFor = (email: string) =>
      reminderEmail.mock.calls.find(([p]) => p.to === email)![0].data.signLink;
    expect(linkFor(client.email)).toBe(portalUrl(slug, '/assinaturas'));
    expect(linkFor(other.signer.email)).toBe(
      `${process.env.FRONTEND_URL}/sign/${other.signer.accessToken}`,
    );
  });

  describe('language', () => {
    const reminderFor = (email: string) =>
      reminderEmail.mock.calls.find(([p]) => p.to === email)![0];

    it('a signer who switched to English after the request was created gets an English reminder', async () => {
      const request = await createSignatureRequestScenario({
        request: { status: SignatureRequestStatus.IN_PROGRESS },
      });
      const signer = await createExternalSigner(request, {
        language: 'pt-BR',
      } as any);
      // Switched on the signing page after the request (and its queued
      // invitation) was created
      await signer.update({ language: 'en' } as any);

      await task.handleCron();

      const params = reminderFor(signer.email);
      expect(params.locale).toBe('en');
      expect(params.subject).toBe(
        'Reminder: document awaiting signature - Test Document',
      );
    });

    it('a signer with no language follows the organization default', async () => {
      const request = await createSignatureRequestScenario({
        request: { status: SignatureRequestStatus.IN_PROGRESS },
      });
      await Organization.update({ defaultLanguage: 'en' } as any, {
        where: { id: request.organizationId },
      });
      const signer = await createExternalSigner(request);

      await task.handleCron();

      expect(reminderFor(signer.email).locale).toBe('en');
    });

    it("an internal signer is reminded in their user's language", async () => {
      const request = await createSignatureRequestScenario({
        request: { status: SignatureRequestStatus.IN_PROGRESS },
      });
      const user = await createUser({ data: { language: 'en' } as any });
      const signer = await createExternalSigner(request, {
        isExternal: false,
        userId: user.id,
        email: user.email,
      });

      await task.handleCron();

      expect(reminderFor(signer.email).locale).toBe('en');
    });
  });
});
