import Organization from '../../../../../database/models/organization.model';
import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../../../tests/mocks/email.mockModule';
import {
  createExternalSigner,
  createSignatureRequestScenario,
} from '../../../../../../tests/helpers/signature-request';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { SignatureInvitationEmailUseCase } from '../../../../email/emails/signatureInvitation.useCase';
import { InternalSignatureInvitationEmailUseCase } from '../../../../email/emails/internalSignatureInvitation.useCase';
import {
  SignatureFlowType,
  SignatureRequest,
  SignatureRequestStatus,
} from '../../../../../database/models/signature-request.model';
import {
  SignatureRequestSigner,
  SignerStatus,
} from '../../../../../database/models/signature-request-signer.model';
import { SignatureRequestCreatedConsumer } from './signatureRequestCreated.consumer';
import { SignatureRequestCreatedPublisherParams } from './signatureRequestCreated.publisher';
import {
  createClientSigner,
  portalUrl,
} from '../../../../../../tests/helpers/portal-signer';

/** The message CreateSignatureRequestUseCase publishes after commit. */
const eventFor = (
  request: SignatureRequest,
  signers: SignatureRequestSigner[],
): SignatureRequestCreatedPublisherParams => ({
  signatureRequestId: request.id,
  organizationId: request.organizationId,
  documentId: request.documentId,
  documentVersionId: request.documentVersionId,
  flowType: request.flowType,
  signers: signers.map((s) => ({
    id: s.id,
    email: s.email,
    name: s.name,
    isExternal: s.isExternal,
    order: s.order,
    accessToken: s.accessToken!,
  })),
});

describe('SignatureRequestCreatedConsumer', () => {
  let module: TestingModule;
  let consumer: SignatureRequestCreatedConsumer;
  let externalEmail: jest.SpyInstance;
  let internalEmail: jest.SpyInstance;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
      providers: [SignatureRequestCreatedConsumer],
    }).compile();
    consumer = module.get(SignatureRequestCreatedConsumer);
  });

  afterAll(async () => {
    await module.close();
  });

  beforeEach(() => {
    // Spies are restored after each test (tests/jest/setupAfterEnv.ts)
    externalEmail = jest.spyOn(
      module.get(SignatureInvitationEmailUseCase),
      'execute',
    );
    internalEmail = jest.spyOn(
      module.get(InternalSignatureInvitationEmailUseCase),
      'execute',
    );
  });

  const sentTo = (spy: jest.SpyInstance) =>
    spy.mock.calls.map(([params]) => params.to as string);

  const reload = (signer: SignatureRequestSigner) =>
    SignatureRequestSigner.findByPk(signer.id);

  it('parallel flow: invites every signer and marks them notified', async () => {
    const request = await createSignatureRequestScenario({
      request: { message: 'Por favor, assine' },
    });
    const external = await createExternalSigner(request, { name: 'Ana' });
    const user = await createUser({ data: {} });
    const internal = await createExternalSigner(request, {
      isExternal: false,
      userId: user.id,
      email: user.email,
    });

    await consumer.handleSignatureRequestCreated(
      eventFor(request, [external, internal]),
    );

    expect(sentTo(externalEmail)).toEqual([external.email]);
    expect(externalEmail.mock.calls[0][0].data).toMatchObject({
      signerName: 'Ana',
      documentName: 'Test Document',
      message: 'Por favor, assine',
      signLink: `${process.env.FRONTEND_URL}/sign/${external.accessToken}`,
    });
    expect(sentTo(internalEmail)).toEqual([internal.email]);
    expect(internalEmail.mock.calls[0][0].data.platformLink).toBe(
      `${process.env.FRONTEND_URL}/dashboard/${request.organizationId}/documents?itemId=${request.documentId}&itemType=document`,
    );

    expect((await reload(external))?.notifiedAt).toBeInstanceOf(Date);
    expect((await reload(internal))?.notifiedAt).toBeInstanceOf(Date);
  });

  it('sequential flow: invites only the first signer', async () => {
    const request = await createSignatureRequestScenario({
      request: { flowType: SignatureFlowType.SEQUENTIAL },
    });
    const first = await createExternalSigner(request, { order: 0 });
    const second = await createExternalSigner(request, { order: 1 });

    await consumer.handleSignatureRequestCreated(
      eventFor(request, [first, second]),
    );

    expect(sentTo(externalEmail)).toEqual([first.email]);
    expect((await reload(second))?.notifiedAt).toBeNull();
  });

  it('redelivered message (at-least-once) does not invite the same signers twice', async () => {
    const request = await createSignatureRequestScenario();
    const a = await createExternalSigner(request);
    const b = await createExternalSigner(request);
    const event = eventFor(request, [a, b]);

    await consumer.handleSignatureRequestCreated(event);
    await consumer.handleSignatureRequestCreated(event);

    expect(sentTo(externalEmail).sort()).toEqual([a.email, b.email].sort());
  });

  it('a failed email for one signer does not stop the others; a redelivery retries only that one', async () => {
    const request = await createSignatureRequestScenario();
    const failing = await createExternalSigner(request);
    const ok = await createExternalSigner(request);
    const event = eventFor(request, [failing, ok]);
    externalEmail.mockImplementationOnce(async () => {
      throw new Error('SES throttled');
    });

    await expect(
      consumer.handleSignatureRequestCreated(event),
    ).resolves.toBeUndefined();

    expect(sentTo(externalEmail)).toEqual([failing.email, ok.email]);
    expect((await reload(failing))?.notifiedAt).toBeNull();
    expect((await reload(ok))?.notifiedAt).toBeInstanceOf(Date);

    externalEmail.mockClear();
    await consumer.handleSignatureRequestCreated(event);
    expect(sentTo(externalEmail)).toEqual([failing.email]);
  });

  it('does not invite anyone when the request was cancelled before the message was consumed', async () => {
    const request = await createSignatureRequestScenario({
      request: {
        status: SignatureRequestStatus.CANCELLED,
        cancelledAt: new Date(),
      },
    });
    const signer = await createExternalSigner(request);

    await consumer.handleSignatureRequestCreated(eventFor(request, [signer]));

    expect(externalEmail).not.toHaveBeenCalled();
  });

  it('does not invite a signer who already signed or declined', async () => {
    const request = await createSignatureRequestScenario();
    const signed = await createExternalSigner(request, {
      status: SignerStatus.SIGNED,
      signedAt: new Date(),
    });
    const declined = await createExternalSigner(request, {
      status: SignerStatus.DECLINED,
      declinedAt: new Date(),
    });

    await consumer.handleSignatureRequestCreated(
      eventFor(request, [signed, declined]),
    );

    expect(externalEmail).not.toHaveBeenCalled();
  });

  it('acks (no retry) and sends nothing when the request no longer exists', async () => {
    const request = await createSignatureRequestScenario();
    const signer = await createExternalSigner(request);
    const event = {
      ...eventFor(request, [signer]),
      signatureRequestId: randomUUID(),
    };

    await expect(
      consumer.handleSignatureRequestCreated(event),
    ).resolves.toBeUndefined();
    expect(externalEmail).not.toHaveBeenCalled();
  });

  it('skips a signer id that no longer exists and still invites the rest', async () => {
    const request = await createSignatureRequestScenario();
    const signer = await createExternalSigner(request);
    const event = eventFor(request, [signer]);
    event.signers.unshift({ ...event.signers[0], id: randomUUID() });

    await consumer.handleSignatureRequestCreated(event);

    expect(sentTo(externalEmail)).toEqual([signer.email]);
  });

  it('rejects a malformed payload so the message is retried, then dead-lettered', async () => {
    // Not a UUID: Postgres rejects the query. DoceraSubscribe retries the
    // message MAX_DELIVERY_RETRIES times, then parks it in the DLQ.
    await expect(
      consumer.handleSignatureRequestCreated({
        signatureRequestId: 'not-a-uuid',
      } as SignatureRequestCreatedPublisherParams),
    ).rejects.toThrow();
    expect(externalEmail).not.toHaveBeenCalled();
  });

  describe('client signers', () => {
    it('invites a client with an active portal account to the portal, others by token link', async () => {
      const request = await createSignatureRequestScenario();
      const { signer: client, slug } = await createClientSigner(request);
      const noAccount = await createClientSigner(request, {
        accountStatus: null,
      });

      await consumer.handleSignatureRequestCreated(
        eventFor(request, [client, noAccount.signer]),
      );

      const linkFor = (email: string) =>
        externalEmail.mock.calls.find(([p]) => p.to === email)![0].data
          .signLink;
      expect(linkFor(client.email)).toBe(portalUrl(slug, '/assinaturas'));
      expect(linkFor(noAccount.signer.email)).toBe(
        `${process.env.FRONTEND_URL}/sign/${noAccount.signer.accessToken}`,
      );
    });
  });

  describe('language', () => {
    const setOrgLanguage = (request: SignatureRequest, language: string) =>
      Organization.update({ defaultLanguage: language } as any, {
        where: { id: request.organizationId },
      });

    it('a signer with no language in an organization whose default is en gets English', async () => {
      const request = await createSignatureRequestScenario();
      await setOrgLanguage(request, 'en');
      const signer = await createExternalSigner(request);

      await consumer.handleSignatureRequestCreated(eventFor(request, [signer]));

      const [params] = externalEmail.mock.calls[0];
      expect(params.locale).toBe('en');
      expect(params.subject).toBe(
        'You have a new document to sign - Test Document',
      );
    });

    it("the signer's own language wins over the organization default", async () => {
      const request = await createSignatureRequestScenario();
      await setOrgLanguage(request, 'en');
      const signer = await createExternalSigner(request, {
        language: 'pt-BR',
      } as any);

      await consumer.handleSignatureRequestCreated(eventFor(request, [signer]));

      const [params] = externalEmail.mock.calls[0];
      expect(params.locale).toBe('pt-BR');
      expect(params.subject).toBe(
        'Você tem um novo documento para assinar - Test Document',
      );
    });

    it("an internal signer gets the email in their user's language", async () => {
      const request = await createSignatureRequestScenario();
      const user = await createUser({ data: { language: 'en' } as any });
      const internal = await createExternalSigner(request, {
        isExternal: false,
        userId: user.id,
        email: user.email,
      });

      await consumer.handleSignatureRequestCreated(
        eventFor(request, [internal]),
      );

      const [params] = internalEmail.mock.calls[0];
      expect(params.locale).toBe('en');
      expect(params.subject).toBe(
        'You have a new document to sign - Test Document',
      );
    });
  });
});
