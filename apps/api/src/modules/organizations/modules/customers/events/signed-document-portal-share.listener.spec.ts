import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import {
  linkNewDocument,
  setupPortalOrg,
} from '../../../../../../tests/helpers/portal';
import { createCustomer } from '../../../../../../tests/factories/customer.factory';
import { createSignatureRequest } from '../../../../../../tests/factories/signature-request.factory';
import { createSignatureRequestSigner } from '../../../../../../tests/factories/signature-request-signer.factory';
import { createStorageFile } from '../../../../../../tests/factories/storageFile.factory';
import AuditLog from '../../../../../database/models/audit-log.model';
import CustomerDocument from '../../../../../database/models/customer-document.model';
import { AuditService } from '../../../../audit/audit.service';
import { SecurityAlertService } from '../../../../audit/services/security-alert.service';
import SignedDocumentVersion from '../../../../../database/models/signed-document-version.model';
import { SignatureRequestStatus } from '../../../../../database/models/signature-request.model';
import { SignerStatus } from '../../../../../database/models/signature-request-signer.model';
import { SignedDocumentPortalShareListener } from './signed-document-portal-share.listener';

describe('SignedDocumentPortalShareListener', () => {
  let module: TestingModule;
  let listener: SignedDocumentPortalShareListener;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        SignedDocumentPortalShareListener,
        AuditService,
        SecurityAlertService,
      ],
    }).compile();
    listener = module.get(SignedDocumentPortalShareListener);
  });

  afterAll(async () => {
    await module.close();
  });

  async function setup(status = SignatureRequestStatus.COMPLETED) {
    const s = await setupPortalOrg();
    const { document, v1 } = await linkNewDocument(s);
    const request = await createSignatureRequest({
      data: {
        organizationId: s.organization.id,
        documentId: document.id,
        documentVersionId: v1.id,
        requestedByUserId: s.user.id,
        status,
      },
    });
    const file = await createStorageFile({
      data: { organizationId: s.organization.id, size: 4321 },
    });
    const signedVersion = await SignedDocumentVersion.create({
      signatureRequestId: request.id,
      documentId: document.id,
      originalVersionId: v1.id,
      storageFileId: file.id,
      documentHash: 'h',
      visualDocumentHash: 'vh',
      hashAlgorithm: 'sha256',
      signaturesCount: 1,
    } as any);
    const addSigner = (data: Record<string, unknown>) =>
      createSignatureRequestSigner({
        data: {
          signatureRequestId: request.id,
          status: SignerStatus.SIGNED,
          ...data,
        } as any,
      });
    const event = {
      signatureRequestId: request.id,
      signedDocumentVersionId: signedVersion.id,
      organizationId: s.organization.id,
      documentId: document.id,
      documentName: document.name,
      signers: [],
    };
    return { s, document, v1, request, signedVersion, addSigner, event };
  }

  const linkOf = (customerId: string, documentId: string) =>
    CustomerDocument.findOne({ where: { customerId, documentId } });

  it('shares the signed copy with the client signer only', async () => {
    const { s, document, v1, signedVersion, addSigner, event } = await setup();
    const other = await createCustomer({
      data: {
        organizationId: s.organization.id,
        name: 'Outro',
        document: '11222333000181',
        createdByMemberId: s.member.id,
      },
    });
    await addSigner({ customerId: s.customer.id });
    await addSigner({ customerId: null });

    await listener.execute(event);

    const link = await linkOf(s.customer.id, document.id);
    expect(link).toMatchObject({
      visibleInPortal: true,
      portalVersionId: v1.id,
      portalSignedVersionId: signedVersion.id,
      sharedByMemberId: s.member.id,
    });
    expect(link!.sharedAt).toBeInstanceOf(Date);
    expect(await linkOf(other.id, document.id)).toBeNull();
  });

  it('audits one system SHARE per client shared, once across redeliveries', async () => {
    const { s, request, document, signedVersion, addSigner, event } =
      await setup();
    const other = await createCustomer({
      data: {
        organizationId: s.organization.id,
        name: 'Outro',
        document: '11222333000181',
        createdByMemberId: s.member.id,
      },
    });
    await addSigner({ customerId: s.customer.id });
    await addSigner({ customerId: other.id });

    await listener.execute(event);
    await listener.execute(event); // redelivery: already shared, no new row

    const logs = await AuditLog.findAll({
      where: {
        organizationId: s.organization.id,
        action: 'share',
        resourceType: 'customer',
      },
    });
    expect(logs.map((l) => l.resourceId).sort()).toEqual(
      [s.customer.id, other.id].sort(),
    );
    for (const log of logs) {
      expect(log.userId).toBeNull();
      expect(log.metadata).toMatchObject({
        actor: { type: 'system', name: 'system:portalSignedShare' },
        details: {
          portalShare: 'signed-copy',
          documentId: document.id,
          signatureRequestId: request.id,
          signedVersionId: signedVersion.id,
        },
      });
    }
  });

  it('creates the link when the client was not linked yet', async () => {
    const { s, document, signedVersion, addSigner, event } = await setup();
    const other = await createCustomer({
      data: {
        organizationId: s.organization.id,
        name: 'Outro',
        document: '11222333000181',
        createdByMemberId: s.member.id,
      },
    });
    await addSigner({ customerId: other.id });

    await listener.execute(event);

    expect(await linkOf(other.id, document.id)).toMatchObject({
      visibleInPortal: true,
      linkedByMemberId: s.member.id,
      portalSignedVersionId: signedVersion.id,
    });
  });

  it('is idempotent on redelivery', async () => {
    const { s, document, addSigner, event } = await setup();
    await addSigner({ customerId: s.customer.id });

    await listener.execute(event);
    await listener.execute(event);

    expect(
      await CustomerDocument.count({
        where: { customerId: s.customer.id, documentId: document.id },
      }),
    ).toBe(1);
  });

  it('ignores signers that did not sign', async () => {
    const { s, document, addSigner, event } = await setup();
    await addSigner({
      customerId: s.customer.id,
      status: SignerStatus.PENDING,
    });
    await CustomerDocument.destroy({ where: { customerId: s.customer.id } });

    await listener.execute(event);

    expect(await linkOf(s.customer.id, document.id)).toBeNull();
  });

  it('shares nothing when the request is not completed', async () => {
    const { s, document, addSigner, event } = await setup(
      SignatureRequestStatus.CANCELLED,
    );
    await addSigner({ customerId: s.customer.id });

    await listener.execute(event);

    expect((await linkOf(s.customer.id, document.id))?.visibleInPortal).toBe(
      false,
    );
  });

  it('ignores a client of another organization', async () => {
    const { s, document, addSigner, event } = await setup();
    const foreign = await setupPortalOrg();
    await addSigner({ customerId: foreign.customer.id });

    await listener.execute(event);

    expect(await linkOf(foreign.customer.id, document.id)).toBeNull();
    expect(s.customer.id).not.toBe(foreign.customer.id);
  });

  it('skips the share when the requester has no member in the org', async () => {
    const { s, document, addSigner, event, request } = await setup();
    const stranger = await setupPortalOrg();
    await request.update({ requestedByUserId: stranger.user.id });
    await addSigner({ customerId: s.customer.id });
    await CustomerDocument.destroy({ where: { customerId: s.customer.id } });

    await listener.execute(event);

    expect(await linkOf(s.customer.id, document.id)).toBeNull();
  });

  it('shares nothing when the client declined (request not completed)', async () => {
    const { s, document, addSigner, event, request } = await setup();
    await request.update({ status: SignatureRequestStatus.IN_PROGRESS });
    await addSigner({
      customerId: s.customer.id,
      status: SignerStatus.DECLINED,
    });

    await listener.execute(event);

    expect((await linkOf(s.customer.id, document.id))?.visibleInPortal).toBe(
      false,
    );
  });

  it('ignores a signed version of another request', async () => {
    const { s, document, addSigner, event, v1 } = await setup();
    const other = await setup();
    await addSigner({ customerId: s.customer.id });

    await listener.execute({
      ...event,
      signedDocumentVersionId: other.signedVersion.id,
    });

    expect((await linkOf(s.customer.id, document.id))?.visibleInPortal).toBe(
      false,
    );
    expect(v1.id).toBeTruthy();
  });

  it('rejects when one client fails, shares the others, and a redelivery completes', async () => {
    const { s, document, addSigner, event } = await setup();
    const other = await createCustomer({
      data: {
        organizationId: s.organization.id,
        name: 'Outro',
        document: '11222333000181',
        createdByMemberId: s.member.id,
      },
    });
    await addSigner({ customerId: s.customer.id });
    await addSigner({ customerId: other.id });
    await CustomerDocument.destroy({ where: { customerId: s.customer.id } });

    const create = jest.spyOn(CustomerDocument, 'create');
    create.mockRejectedValueOnce(new Error('boom'));
    await expect(listener.execute(event)).rejects.toThrow(/boom/);
    create.mockRestore();

    const shared = await CustomerDocument.count({
      where: { documentId: document.id, visibleInPortal: true },
    });
    expect(shared).toBe(1);

    await listener.execute(event);

    for (const id of [s.customer.id, other.id]) {
      expect(
        await CustomerDocument.count({
          where: { customerId: id, documentId: document.id },
        }),
      ).toBe(1);
      expect((await linkOf(id, document.id))?.visibleInPortal).toBe(true);
    }
  });
});
