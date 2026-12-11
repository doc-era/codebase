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
import { DocumentSignedConsumer } from './documentSigned.consumer';
import {
  createClientSigner,
  portalUrl,
} from '../../../../../../tests/helpers/portal-signer';

describe('DocumentSignedConsumer (next signer in a sequential flow)', () => {
  let module: TestingModule;
  let consumer: DocumentSignedConsumer;
  let externalEmail: jest.SpyInstance;
  let internalEmail: jest.SpyInstance;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
      providers: [DocumentSignedConsumer],
    }).compile();
    consumer = module.get(DocumentSignedConsumer);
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

  /** A sequential request where the signer at order 0 just signed. */
  const firstSignerSigned = async (request: Partial<SignatureRequest> = {}) => {
    const signatureRequest = await createSignatureRequestScenario({
      request: {
        flowType: SignatureFlowType.SEQUENTIAL,
        status: SignatureRequestStatus.IN_PROGRESS,
        ...request,
      },
    });
    const first = await createExternalSigner(signatureRequest, {
      order: 0,
      status: SignerStatus.SIGNED,
      signedAt: new Date(),
      notifiedAt: new Date(),
    });
    return { signatureRequest, first };
  };

  const eventFor = (
    signatureRequest: SignatureRequest,
    signer: SignatureRequestSigner,
  ) => ({
    signatureRequestId: signatureRequest.id,
    signerId: signer.id,
    signatureId: randomUUID(),
    email: signer.email,
  });

  it('invites the next external signer with the public signing link and marks them notified', async () => {
    const { signatureRequest, first } = await firstSignerSigned();
    const second = await createExternalSigner(signatureRequest, {
      order: 1,
      name: 'Bruno',
    });
    const third = await createExternalSigner(signatureRequest, { order: 2 });

    await consumer.handleDocumentSigned(eventFor(signatureRequest, first));

    expect(sentTo(externalEmail)).toEqual([second.email]);
    expect(externalEmail.mock.calls[0][0].data).toMatchObject({
      signerName: 'Bruno',
      signLink: `${process.env.FRONTEND_URL}/sign/${second.accessToken}`,
    });
    expect(
      (await SignatureRequestSigner.findByPk(second.id))?.notifiedAt,
    ).toBeInstanceOf(Date);
    expect(
      (await SignatureRequestSigner.findByPk(third.id))?.notifiedAt,
    ).toBeNull();
  });

  it('invites an internal next signer with the platform link', async () => {
    const { signatureRequest, first } = await firstSignerSigned();
    const user = await createUser({ data: {} });
    const second = await createExternalSigner(signatureRequest, {
      order: 1,
      isExternal: false,
      userId: user.id,
      email: user.email,
    });

    await consumer.handleDocumentSigned(eventFor(signatureRequest, first));

    expect(externalEmail).not.toHaveBeenCalled();
    expect(sentTo(internalEmail)).toEqual([second.email]);
    expect(internalEmail.mock.calls[0][0].data.platformLink).toContain(
      `/dashboard/${signatureRequest.organizationId}/documents?itemId=${signatureRequest.documentId}`,
    );
  });

  it('redelivered event (at-least-once) does not invite the next signer twice', async () => {
    const { signatureRequest, first } = await firstSignerSigned();
    const second = await createExternalSigner(signatureRequest, { order: 1 });
    const event = eventFor(signatureRequest, first);

    await consumer.handleDocumentSigned(event);
    await consumer.handleDocumentSigned(event);

    expect(sentTo(externalEmail)).toEqual([second.email]);
  });

  it('does nothing for parallel requests (everyone was invited up front)', async () => {
    const signatureRequest = await createSignatureRequestScenario({
      request: { flowType: SignatureFlowType.PARALLEL },
    });
    const first = await createExternalSigner(signatureRequest, {
      status: SignerStatus.SIGNED,
    });
    await createExternalSigner(signatureRequest, { order: 1 });

    await consumer.handleDocumentSigned(eventFor(signatureRequest, first));

    expect(externalEmail).not.toHaveBeenCalled();
  });

  it('does nothing after the last signer', async () => {
    const { signatureRequest, first } = await firstSignerSigned({
      status: SignatureRequestStatus.COMPLETED,
    });

    await consumer.handleDocumentSigned(eventFor(signatureRequest, first));

    expect(externalEmail).not.toHaveBeenCalled();
    expect(internalEmail).not.toHaveBeenCalled();
  });

  it('does not invite the next signer once the request was cancelled', async () => {
    const { signatureRequest, first } = await firstSignerSigned({
      status: SignatureRequestStatus.CANCELLED,
      cancelledAt: new Date(),
    });
    await createExternalSigner(signatureRequest, { order: 1 });

    await consumer.handleDocumentSigned(eventFor(signatureRequest, first));

    expect(externalEmail).not.toHaveBeenCalled();
  });

  it('acks without emails when the request or the signer no longer exists', async () => {
    const { signatureRequest, first } = await firstSignerSigned();
    await createExternalSigner(signatureRequest, { order: 1 });

    await expect(
      consumer.handleDocumentSigned({
        ...eventFor(signatureRequest, first),
        signatureRequestId: randomUUID(),
      }),
    ).resolves.toBeUndefined();
    await expect(
      consumer.handleDocumentSigned({
        ...eventFor(signatureRequest, first),
        signerId: randomUUID(),
      }),
    ).resolves.toBeUndefined();

    expect(externalEmail).not.toHaveBeenCalled();
  });

  it('rethrows when the email cannot be sent, so the message is retried and the signer stays un-notified', async () => {
    const { signatureRequest, first } = await firstSignerSigned();
    const second = await createExternalSigner(signatureRequest, { order: 1 });
    externalEmail.mockRejectedValueOnce(new Error('SES down'));

    await expect(
      consumer.handleDocumentSigned(eventFor(signatureRequest, first)),
    ).rejects.toThrow('SES down');
    expect(
      (await SignatureRequestSigner.findByPk(second.id))?.notifiedAt,
    ).toBeNull();

    // The retry succeeds
    await consumer.handleDocumentSigned(eventFor(signatureRequest, first));
    expect(sentTo(externalEmail)).toEqual([second.email, second.email]);
    expect(
      (await SignatureRequestSigner.findByPk(second.id))?.notifiedAt,
    ).toBeInstanceOf(Date);
  });

  describe('sequential chain external -> portal client -> external', () => {
    it('sends the portal link only to the client in the chain', async () => {
      const { signatureRequest, first } = await firstSignerSigned();
      const { signer: client, slug } = await createClientSigner(
        signatureRequest,
        { data: { order: 1 } },
      );
      const last = await createExternalSigner(signatureRequest, { order: 2 });

      await consumer.handleDocumentSigned(eventFor(signatureRequest, first));
      expect(externalEmail.mock.calls[0][0].data.signLink).toBe(
        portalUrl(slug, '/assinaturas'),
      );

      await client.update({
        status: SignerStatus.SIGNED,
        signedAt: new Date(),
      });
      await consumer.handleDocumentSigned(eventFor(signatureRequest, client));
      expect(externalEmail.mock.calls[1][0].to).toBe(last.email);
      expect(externalEmail.mock.calls[1][0].data.signLink).toBe(
        `${process.env.FRONTEND_URL}/sign/${last.accessToken}`,
      );
    });

    it('uses the token link when the client has no active account', async () => {
      const { signatureRequest, first } = await firstSignerSigned();
      const { signer: client } = await createClientSigner(signatureRequest, {
        accountStatus: 'invited',
        data: { order: 1 },
      });

      await consumer.handleDocumentSigned(eventFor(signatureRequest, first));

      expect(externalEmail.mock.calls[0][0].data.signLink).toBe(
        `${process.env.FRONTEND_URL}/sign/${client.accessToken}`,
      );
    });
  });

  describe('language', () => {
    it('invites the next external signer in their language (org default when unset)', async () => {
      const { signatureRequest, first } = await firstSignerSigned();
      await Organization.update({ defaultLanguage: 'en' } as any, {
        where: { id: signatureRequest.organizationId },
      });
      await createExternalSigner(signatureRequest, { order: 1 });

      await consumer.handleDocumentSigned(eventFor(signatureRequest, first));

      const [params] = externalEmail.mock.calls[0];
      expect(params.locale).toBe('en');
      expect(params.subject).toBe(
        'You have a new document to sign - Test Document',
      );
    });

    it("invites the next internal signer in their user's language", async () => {
      const { signatureRequest, first } = await firstSignerSigned();
      const user = await createUser({ data: { language: 'en' } as any });
      await createExternalSigner(signatureRequest, {
        order: 1,
        isExternal: false,
        userId: user.id,
        email: user.email,
      });

      await consumer.handleDocumentSigned(eventFor(signatureRequest, first));

      const [params] = internalEmail.mock.calls[0];
      expect(params.locale).toBe('en');
      expect(params.subject).toBe(
        'You have a new document to sign - Test Document',
      );
    });
  });
});
