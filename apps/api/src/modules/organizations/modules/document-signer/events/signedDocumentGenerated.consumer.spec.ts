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
});
