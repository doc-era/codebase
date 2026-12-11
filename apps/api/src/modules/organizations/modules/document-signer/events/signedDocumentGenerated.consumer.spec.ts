import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../../../tests/mocks/email.mockModule';
import {
  createExternalSigner,
  createSignatureRequestScenario,
} from '../../../../../../tests/helpers/signature-request';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { ExternalSignedDocumentReadyEmailUseCase } from '../../../../email/emails/externalSignedDocumentReady.useCase';
import { InternalSignedDocumentReadyEmailUseCase } from '../../../../email/emails/internalSignedDocumentReady.useCase';
import { SignatureRequest } from '../../../../../database/models/signature-request.model';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import Organization from '../../../../../database/models/organization.model';
import { SignedDocumentGeneratedConsumer } from './signedDocumentGenerated.consumer';
import { SignedDocumentGeneratedPublisherParams } from './signedDocumentGenerated.publisher';
import {
  createClientSigner,
  portalUrl,
} from '../../../../../../tests/helpers/portal-signer';

describe('SignedDocumentGeneratedConsumer', () => {
  let module: TestingModule;
  let consumer: SignedDocumentGeneratedConsumer;
  let externalEmail: jest.SpyInstance;
  let internalEmail: jest.SpyInstance;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
      providers: [SignedDocumentGeneratedConsumer],
    }).compile();
    consumer = module.get(SignedDocumentGeneratedConsumer);
  });

  afterAll(async () => {
    await module.close();
  });

  beforeEach(() => {
    externalEmail = jest.spyOn(
      module.get(ExternalSignedDocumentReadyEmailUseCase),
      'execute',
    );
    internalEmail = jest.spyOn(
      module.get(InternalSignedDocumentReadyEmailUseCase),
      'execute',
    );
  });

  const sentTo = (spy: jest.SpyInstance) =>
    spy.mock.calls.map(([params]) => params.to as string);

  const eventFor = (
    request: SignatureRequest,
    signers: SignatureRequestSigner[],
  ): SignedDocumentGeneratedPublisherParams => ({
    signatureRequestId: request.id,
    signedDocumentVersionId: randomUUID(),
    organizationId: request.organizationId,
    documentId: request.documentId,
    documentName: 'Contrato',
    signers: signers.map((s) => ({
      id: s.id,
      email: s.email,
      name: s.name,
      isExternal: s.isExternal,
    })),
  });

  it('sends external signers a code-protected download link and internal ones a platform link', async () => {
    const request = await createSignatureRequestScenario();
    const external = await createExternalSigner(request);
    const user = await createUser({ data: {} });
    const internal = await createExternalSigner(request, {
      isExternal: false,
      userId: user.id,
      email: user.email,
    });
    const organization = await Organization.findByPk(request.organizationId);

    await consumer.handleSignedDocumentGenerated(
      eventFor(request, [external, internal]),
    );

    expect(sentTo(externalEmail)).toEqual([external.email]);
    expect(externalEmail.mock.calls[0][0].data).toMatchObject({
      organizationName: organization!.name,
      downloadLink: `${process.env.FRONTEND_URL}/download/${external.accessToken}`,
    });
    expect(sentTo(internalEmail)).toEqual([internal.email]);
    expect(internalEmail.mock.calls[0][0].data.platformLink).toContain(
      `/dashboard/${request.organizationId}/documents?itemId=${request.documentId}`,
    );
  });

  it('one failed email or missing signer does not stop the others', async () => {
    const request = await createSignatureRequestScenario();
    const failing = await createExternalSigner(request);
    const ok = await createExternalSigner(request);
    const event = eventFor(request, [failing, ok]);
    event.signers.unshift({ ...event.signers[0], id: randomUUID() });
    externalEmail.mockImplementation(async (params) => {
      if (params.to === failing.email) throw new Error('SES throttled');
    });

    await expect(
      consumer.handleSignedDocumentGenerated(event),
    ).resolves.toBeUndefined();

    expect(sentTo(externalEmail)).toEqual([failing.email, ok.email]);
  });

  describe('redelivery (the outbox delivers at least once)', () => {
    it('a redelivered event sends no second "documento pronto" email', async () => {
      const request = await createSignatureRequestScenario();
      const external = await createExternalSigner(request);
      const event = eventFor(request, [external]);

      await consumer.handleSignedDocumentGenerated(event);
      await Promise.all([
        consumer.handleSignedDocumentGenerated(event),
        consumer.handleSignedDocumentGenerated(event),
      ]);

      expect(sentTo(externalEmail)).toEqual([external.email]);
      await external.reload();
      expect(external.signedDocumentNotifiedVersionId).toBe(
        event.signedDocumentVersionId,
      );
    });

    it('a new signed version of the same request is announced again', async () => {
      const request = await createSignatureRequestScenario();
      const external = await createExternalSigner(request);

      await consumer.handleSignedDocumentGenerated(
        eventFor(request, [external]),
      );
      await consumer.handleSignedDocumentGenerated(
        eventFor(request, [external]),
      );

      expect(sentTo(externalEmail)).toEqual([external.email, external.email]);
    });

    it('a failed email is not marked as sent, so a replay retries it', async () => {
      const request = await createSignatureRequestScenario();
      const external = await createExternalSigner(request);
      const event = eventFor(request, [external]);
      externalEmail.mockRejectedValueOnce(new Error('SES throttled'));

      await consumer.handleSignedDocumentGenerated(event);
      await consumer.handleSignedDocumentGenerated(event);

      expect(sentTo(externalEmail)).toEqual([external.email, external.email]);
      await external.reload();
      expect(external.signedDocumentNotifiedVersionId).toBe(
        event.signedDocumentVersionId,
      );
    });

    it('ignores a signer id that belongs to another request', async () => {
      const request = await createSignatureRequestScenario();
      const other = await createSignatureRequestScenario();
      const foreign = await createExternalSigner(other);

      await consumer.handleSignedDocumentGenerated(
        eventFor(request, [foreign]),
      );

      expect(sentTo(externalEmail)).toEqual([]);
    });
  });

  it('links a client with an active portal account to the portal documents, others to the token download', async () => {
    const request = await createSignatureRequestScenario();
    const { signer: client, slug } = await createClientSigner(request);
    const plain = await createClientSigner(request, {
      accountStatus: 'disabled',
    });

    await consumer.handleSignedDocumentGenerated(
      eventFor(request, [client, plain.signer]),
    );

    const linkFor = (email: string) =>
      externalEmail.mock.calls.find(([p]) => p.to === email)![0].data
        .downloadLink;
    expect(linkFor(client.email)).toBe(portalUrl(slug, '/documentos'));
    expect(linkFor(plain.signer.email)).toBe(
      `${process.env.FRONTEND_URL}/download/${plain.signer.accessToken}`,
    );
  });

  describe('language', () => {
    it('external signers get the email in their language, falling back to the org default', async () => {
      const request = await createSignatureRequestScenario();
      await Organization.update({ defaultLanguage: 'en' } as any, {
        where: { id: request.organizationId },
      });
      const inherits = await createExternalSigner(request);
      const pt = await createExternalSigner(request, {
        language: 'pt-BR',
      } as any);

      await consumer.handleSignedDocumentGenerated(
        eventFor(request, [inherits, pt]),
      );

      const call = (email: string) =>
        externalEmail.mock.calls.find(([p]) => p.to === email)![0];
      expect(call(inherits.email).locale).toBe('en');
      expect(call(inherits.email).subject).toBe(
        'Signed document ready to download - Contrato',
      );
      expect(call(pt.email).locale).toBe('pt-BR');
      expect(call(pt.email).subject).toBe(
        'Documento assinado pronto para download - Contrato',
      );
    });

    it("internal signers get the email in their user's language", async () => {
      const request = await createSignatureRequestScenario();
      const user = await createUser({ data: { language: 'en' } as any });
      const internal = await createExternalSigner(request, {
        isExternal: false,
        userId: user.id,
        email: user.email,
      });

      await consumer.handleSignedDocumentGenerated(
        eventFor(request, [internal]),
      );

      const [params] = internalEmail.mock.calls[0];
      expect(params.locale).toBe('en');
      expect(params.subject).toBe('Signed document ready - Contrato');
    });
  });
});
