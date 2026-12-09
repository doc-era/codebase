import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import { Injectable } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../../../tests/mocks/email.mockModule';
import { InMemoryBus } from '../../../../../../tests/helpers/in-memory-bus';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../tests/factories/storageFile.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { InternalSignatureInvitationEmailUseCase } from '../../../../email/emails/internalSignatureInvitation.useCase';
import { InternalSignedDocumentReadyEmailUseCase } from '../../../../email/emails/internalSignedDocumentReady.useCase';
import { GetFileUseCase } from '../../../../storage/useCases/getFile.useCase';
import { SaveFileRecordUseCase } from '../../../../storage/useCases/saveFileRecord.useCase';
import { GetDecryptedCertificateUseCase } from '../../../../users/modules/certificates/useCases/get-decrypted-certificate.useCase';
import {
  SignatureFlowType,
  SignatureRequest,
  SignatureRequestStatus,
} from '../../../../../database/models/signature-request.model';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import { CreateSignatureRequestUseCase } from '../useCases/create-signature-request.useCase';
import { DecryptProtectedPdfUseCase } from '../useCases/decrypt-protected-pdf.useCase';
import { AuthenticateAndSignUseCase } from '../useCases/authenticate-and-sign.useCase';
import { GenerateSignedDocumentUseCase } from '../useCases/generate-signed-document.useCase';
import { SignatureRequestCreatedPublisher } from './signatureRequestCreated.publisher';
import { SignatureRequestCreatedConsumer } from './signatureRequestCreated.consumer';
import { DocumentSignedPublisher } from './documentSigned.publisher';
import { DocumentSignedConsumer } from './documentSigned.consumer';
import { SignatureRequestCompletedPublisher } from './signatureRequestCompleted.publisher';
import { SignatureRequestCompletedConsumer } from './signatureRequestCompleted.consumer';
import { SignedDocumentGeneratedPublisher } from './signedDocumentGenerated.publisher';
import { SignedDocumentGeneratedConsumer } from './signedDocumentGenerated.consumer';

/**
 * PDF stamping / PAdES signing is covered by its own specs; here it only has
 * to publish signed-document.generated the way the real use case does after
 * commit, so the rest of the chain runs for real.
 */
@Injectable()
class FakeGenerateSignedDocumentUseCase {
  calls: string[] = [];

  constructor(private readonly publisher: SignedDocumentGeneratedPublisher) {}

  async execute({ signatureRequestId }: { signatureRequestId: string }) {
    this.calls.push(signatureRequestId);
    const request = await SignatureRequest.findByPk(signatureRequestId, {
      include: ['document', 'signers'],
    });
    await this.publisher.execute({
      signatureRequestId,
      signedDocumentVersionId: signatureRequestId,
      organizationId: request!.organizationId,
      documentId: request!.documentId,
      documentName: request!.document.name,
      signers: request!.signers!.map((s) => ({
        id: s.id,
        email: s.email,
        name: s.name,
        isExternal: s.isExternal,
      })),
    });
    return { signedDocumentVersion: { id: signatureRequestId } };
  }
}

describe('Journey: sequential signature request over the event bus', () => {
  let module: TestingModule;
  const bus = new InMemoryBus();

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
      providers: [
        CreateSignatureRequestUseCase,
        DecryptProtectedPdfUseCase,
        GetFileUseCase,
        SaveFileRecordUseCase,
        AuthenticateAndSignUseCase,
        GetDecryptedCertificateUseCase,
        SignatureRequestCreatedPublisher,
        DocumentSignedPublisher,
        SignatureRequestCompletedPublisher,
        SignedDocumentGeneratedPublisher,
        SignatureRequestCreatedConsumer,
        DocumentSignedConsumer,
        SignatureRequestCompletedConsumer,
        SignedDocumentGeneratedConsumer,
        {
          provide: GenerateSignedDocumentUseCase,
          useClass: FakeGenerateSignedDocumentUseCase,
        },
      ],
    })
      .overrideProvider(AmqpConnection)
      .useValue(bus.connection)
      .compile();

    bus.subscribe(module, [
      SignatureRequestCreatedConsumer,
      DocumentSignedConsumer,
      SignatureRequestCompletedConsumer,
      SignedDocumentGeneratedConsumer,
    ]);
  });

  afterAll(async () => {
    await module.close();
  });

  it('invites signers one at a time, then tells everyone the signed document is ready', async () => {
    const invitation = jest.spyOn(
      module.get(InternalSignatureInvitationEmailUseCase),
      'execute',
    );
    const ready = jest.spyOn(
      module.get(InternalSignedDocumentReadyEmailUseCase),
      'execute',
    );
    const sentTo = (spy: jest.SpyInstance) =>
      spy.mock.calls.map(([params]) => params.to as string);

    // Setup: org, requester and two internal signers with passwords
    const organization = await createOrganization({
      data: { name: generateUniqueOrgName() },
    });
    const password = 'Senha-Forte-123';
    const hashed = await bcrypt.hash(password, 4);
    const [requester, alice, bob] = await Promise.all(
      ['requester', 'alice', 'bob'].map((who) =>
        createUser({
          data: { email: generateUniqueEmail(who), password: hashed },
        }),
      ),
    );
    for (const user of [requester, alice, bob]) {
      await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
    }
    const file = await createStorageFile({
      data: { organizationId: organization.id, uploadedBy: requester.id },
    });
    const document = await createDocument({
      data: {
        organizationId: organization.id,
        name: 'Contrato de Prestação',
        createdByUserId: requester.id,
      },
    });
    const version = await createDocumentVersion({
      data: {
        documentId: document.id,
        storageFileId: file.id,
        uploadedByUserId: requester.id,
      },
    });

    // 1. Requester creates a sequential request (Alice, then Bob)
    const created = await module.get(CreateSignatureRequestUseCase).execute({
      organizationId: organization.id,
      documentVersionId: version.id,
      flowType: SignatureFlowType.SEQUENTIAL,
      requestedByUserId: requester.id,
      signers: [
        {
          userId: alice.id,
          email: alice.email,
          name: 'Alice',
          isExternal: false,
          order: 0,
        },
        {
          userId: bob.id,
          email: bob.email,
          name: 'Bob',
          isExternal: false,
          order: 1,
        },
      ],
    });
    expect(bus.routingKeys()).toEqual(['signature-request.created']);

    await bus.deliverAll();
    expect(sentTo(invitation)).toEqual([alice.email]);

    const signerFor = (email: string) =>
      SignatureRequestSigner.findOne({
        where: { signatureRequestId: created.id, email },
      });
    const sign = async (email: string) =>
      module.get(AuthenticateAndSignUseCase).execute({
        signatureRequestId: created.id,
        signerId: (await signerFor(email))!.id,
        email,
        password,
        ipAddress: '200.100.50.1',
        userAgent: 'jest',
      });

    // 2. Alice signs; document.signed is delivered twice (at-least-once)
    await sign(alice.email);
    await bus.deliverAll({ times: 2 });
    expect(sentTo(invitation)).toEqual([alice.email, bob.email]);
    expect((await signerFor(bob.email))?.notifiedAt).toBeInstanceOf(Date);

    // 3. Bob signs: the request completes and the signed document is built
    await sign(bob.email);
    await bus.deliverAll();

    const request = await SignatureRequest.findByPk(created.id);
    expect(request?.status).toBe(SignatureRequestStatus.COMPLETED);
    const generator = module.get<unknown>(
      GenerateSignedDocumentUseCase,
    ) as FakeGenerateSignedDocumentUseCase;
    expect(generator.calls).toEqual([created.id]);
    expect(sentTo(invitation)).toEqual([alice.email, bob.email]);
    expect(sentTo(ready).sort()).toEqual([alice.email, bob.email].sort());
    expect(ready.mock.calls[0][0].data.documentName).toBe(
      'Contrato de Prestação',
    );

    expect(bus.routingKeys()).toEqual([
      'signature-request.created',
      'document.signed',
      'document.signed',
      'signature-request.completed',
      'signed-document.generated',
    ]);
  });
});
