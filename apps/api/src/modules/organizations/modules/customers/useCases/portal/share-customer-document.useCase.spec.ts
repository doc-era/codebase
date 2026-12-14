import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../../../../tests/mocks/email.mockModule';
import { createCustomerAccount } from '../../../../../../../tests/factories/customerAccount.factory';
import {
  addDocumentVersion,
  linkNewDocument,
  setupPortalOrg,
} from '../../../../../../../tests/helpers/portal';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createSignatureRequest } from '../../../../../../../tests/factories/signature-request.factory';
import SignedDocumentVersion from '../../../../../../database/models/signed-document-version.model';
import { AuditService } from '../../../../../audit/audit.service';
import { SecurityAlertService } from '../../../../../audit/services/security-alert.service';
import { PortalDocumentSharedEmailUseCase } from '../../../../../email/emails/portalDocumentShared.useCase';
import CustomerDocument from '../../../../../../database/models/customer-document.model';
import Document from '../../../../../../database/models/document.model';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';
import { ShareCustomerDocumentUseCase } from './share-customer-document.useCase';
import { UnshareCustomerDocumentUseCase } from './unshare-customer-document.useCase';
import { UpdateSharedDocumentVersionUseCase } from './update-shared-document-version.useCase';
import { ListCustomerDocumentsUseCase } from '../list-customer-documents.useCase';
import CustomerSettings from '../../../../../../database/models/customer-settings.model';
import { CheckDocumentAccessUseCase } from '../../../documents/useCases/check-document-access.useCase';
import { createOrganizationDepartment } from '../../../../../../../tests/factories/organizationDepartment.factory';
import { createDocumentDepartment } from '../../../../../../../tests/factories/documentDepartment.factory';

describe('Client portal document sharing', () => {
  let module: TestingModule;
  let share: ShareCustomerDocumentUseCase;
  let unshare: UnshareCustomerDocumentUseCase;
  let updateVersion: UpdateSharedDocumentVersionUseCase;
  let list: ListCustomerDocumentsUseCase;
  let emailSpy: jest.SpyInstance;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
      providers: [
        ShareCustomerDocumentUseCase,
        UnshareCustomerDocumentUseCase,
        UpdateSharedDocumentVersionUseCase,
        ListCustomerDocumentsUseCase,
        GetCurrentMemberUseCase,
        CheckDocumentAccessUseCase,
        AuditService,
        SecurityAlertService,
      ],
    }).compile();
    share = module.get(ShareCustomerDocumentUseCase);
    unshare = module.get(UnshareCustomerDocumentUseCase);
    updateVersion = module.get(UpdateSharedDocumentVersionUseCase);
    list = module.get(ListCustomerDocumentsUseCase);
  });

  beforeEach(() => {
    emailSpy = jest
      .spyOn(module.get(PortalDocumentSharedEmailUseCase), 'execute')
      .mockResolvedValue();
  });

  afterEach(() => emailSpy.mockRestore());

  afterAll(async () => {
    await module.close();
  });

  const p = (
    s: Awaited<ReturnType<typeof setupPortalOrg>>,
    documentId: string,
    extra: Record<string, unknown> = {},
  ) => ({
    organizationId: s.organization.id,
    customerId: s.customer.id,
    documentId,
    userId: s.user.id,
    ...extra,
  });

  const row = (documentId: string, customerId: string) =>
    CustomerDocument.findOne({ where: { documentId, customerId } });

  /** Puts the document in a department the member (s.user) is not part of. */
  const restrictToOtherDepartment = async (
    s: Awaited<ReturnType<typeof setupPortalOrg>>,
    documentId: string,
  ) => {
    const department = await createOrganizationDepartment({
      organizationId: s.organization.id,
      data: { name: `Restrito ${documentId.slice(0, 8)}` },
    });
    await createDocumentDepartment({
      data: { documentId, departmentId: department.id },
    });
  };

  describe('share', () => {
    it('pins the latest version and records who shared', async () => {
      const s = await setupPortalOrg();
      const { document, v1 } = await linkNewDocument(s);
      const v2 = await addDocumentVersion(s, document.id, 2);

      await share.execute(p(s, document.id));

      const link = await row(document.id, s.customer.id);
      expect(link?.visibleInPortal).toBe(true);
      expect(link?.portalVersionId).toBe(v2.id);
      expect(link?.portalVersionId).not.toBe(v1.id);
      expect(link?.sharedAt).toBeInstanceOf(Date);
      expect(link?.sharedByMemberId).toBe(s.member.id);
    });

    it('404s when the document is not linked to that customer', async () => {
      const s = await setupPortalOrg();
      const other = await createDocument({
        data: { organizationId: s.organization.id, createdByUserId: s.user.id },
      });
      await expect(share.execute(p(s, other.id))).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.notFound',
      });
    });

    it('404s for a member without department access to the document (link unchanged)', async () => {
      const s = await setupPortalOrg();
      const { document } = await linkNewDocument(s);
      await restrictToOtherDepartment(s, document.id);

      await expect(share.execute(p(s, document.id))).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.notFound',
      });
      const link = await row(document.id, s.customer.id);
      expect(link?.visibleInPortal).toBe(false);
      expect(link?.portalVersionId).toBeNull();
      expect(link?.sharedAt).toBeNull();
    });

    it('404s for a customer of another organization', async () => {
      const s = await setupPortalOrg();
      const s2 = await setupPortalOrg();
      const { document } = await linkNewDocument(s2);
      await expect(
        share.execute({ ...p(s, document.id), customerId: s2.customer.id }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.customers.notFound',
      });
      expect((await row(document.id, s2.customer.id))?.visibleInPortal).toBe(
        false,
      );
    });

    it('404s for a trashed document', async () => {
      const s = await setupPortalOrg();
      const { document } = await linkNewDocument(s);
      await Document.update(
        { deletedAt: new Date() },
        { where: { id: document.id } },
      );
      await expect(share.execute(p(s, document.id))).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.notFound',
      });
    });

    it('400s when the portal is disabled', async () => {
      const s = await setupPortalOrg({ portalEnabled: false });
      const { document } = await linkNewDocument(s);
      await expect(share.execute(p(s, document.id))).rejects.toMatchObject({
        status: 400,
        code: 'errors.customers.portalInactive',
      });
    });

    it('emails the client when notify is true and the account is active', async () => {
      const s = await setupPortalOrg();
      await createCustomerAccount({
        organizationId: s.organization.id,
        customerId: s.customer.id,
        email: 'cliente@example.com',
      });
      const { document } = await linkNewDocument(s);

      await share.execute(p(s, document.id, { notify: true }));

      expect(emailSpy).toHaveBeenCalledTimes(1);
      const arg = emailSpy.mock.calls[0][0];
      expect(arg.to).toBe('cliente@example.com');
      expect(arg.subject).toBe('Novo documento disponível no portal');
      expect(arg.data.organizationName).toBe(s.organization.name);
      expect(arg.data.portalLink).toMatch(/\/documentos$/);
    });

    it('emails in the customer language, else the organization default', async () => {
      const s = await setupPortalOrg();
      await s.organization.update({ defaultLanguage: 'en' });
      await createCustomerAccount({
        organizationId: s.organization.id,
        customerId: s.customer.id,
        email: 'cliente@example.com',
      });
      const { document } = await linkNewDocument(s);

      await share.execute(p(s, document.id, { notify: true }));
      expect(emailSpy.mock.calls[0][0]).toMatchObject({
        locale: 'en',
        subject: 'New document available on the portal',
      });

      emailSpy.mockClear();
      await s.customer.update({ language: 'pt-BR' });
      await share.execute(p(s, document.id, { notify: true }));
      expect(emailSpy.mock.calls[0][0]).toMatchObject({
        locale: 'pt-BR',
        subject: 'Novo documento disponível no portal',
      });
    });
    it('does not email without notify, or when the account is not active', async () => {
      const s = await setupPortalOrg();
      await createCustomerAccount({
        organizationId: s.organization.id,
        customerId: s.customer.id,
      });
      const a = await linkNewDocument(s);
      await share.execute(p(s, a.document.id));
      expect(emailSpy).not.toHaveBeenCalled();

      const s2 = await setupPortalOrg();
      await createCustomerAccount({
        organizationId: s2.organization.id,
        customerId: s2.customer.id,
        status: 'invited',
        password: null,
      });
      const b = await linkNewDocument(s2);
      await share.execute(p(s2, b.document.id, { notify: true }));
      expect(emailSpy).not.toHaveBeenCalled();
    });

    it('still succeeds when the email fails', async () => {
      const s = await setupPortalOrg();
      await createCustomerAccount({
        organizationId: s.organization.id,
        customerId: s.customer.id,
      });
      const { document } = await linkNewDocument(s);
      emailSpy.mockRejectedValue(new Error('smtp down'));
      await share.execute(p(s, document.id, { notify: true }));
      expect((await row(document.id, s.customer.id))?.visibleInPortal).toBe(
        true,
      );
    });
  });

  describe('list and update-version', () => {
    it('flags portalOutdated after a new version and update-version moves the pin', async () => {
      const s = await setupPortalOrg();
      const { document, v1 } = await linkNewDocument(s);
      await share.execute(p(s, document.id));
      const v2 = await addDocumentVersion(s, document.id, 2);

      const listParams = {
        organizationId: s.organization.id,
        customerId: s.customer.id,
        userId: s.user.id,
      };
      let item = (await list.execute(listParams)).data[0];
      expect(item).toMatchObject({
        visibleInPortal: true,
        portalVersionId: v1.id,
        latestVersionId: v2.id,
        portalOutdated: true,
      });

      await updateVersion.execute(p(s, document.id));
      item = (await list.execute(listParams)).data[0];
      expect(item).toMatchObject({
        portalVersionId: v2.id,
        latestVersionId: v2.id,
        portalOutdated: false,
      });
    });

    it('clears the signed copy on update, re-share and unshare', async () => {
      const s = await setupPortalOrg();
      const { document, v1 } = await linkNewDocument(s);
      await share.execute(p(s, document.id));
      const signedFile = await addDocumentVersion(s, document.id, 9);
      const pin = async () => {
        const request = await createSignatureRequest({
          data: {
            organizationId: s.organization.id,
            documentId: document.id,
            documentVersionId: v1.id,
            requestedByUserId: s.user.id,
          },
        });
        const sv = await SignedDocumentVersion.create({
          signatureRequestId: request.id,
          documentId: document.id,
          originalVersionId: v1.id,
          storageFileId: signedFile.storageFileId,
          documentHash: 'h',
          visualDocumentHash: 'vh',
          hashAlgorithm: 'sha256',
          signaturesCount: 1,
        } as any);
        await CustomerDocument.update(
          { portalSignedVersionId: sv.id },
          { where: { documentId: document.id, customerId: s.customer.id } },
        );
      };
      const current = async () =>
        (await row(document.id, s.customer.id))!.portalSignedVersionId;

      await pin();
      expect(await current()).not.toBeNull();
      await updateVersion.execute(p(s, document.id));
      expect(await current()).toBeNull();

      await pin();
      await share.execute(p(s, document.id));
      expect(await current()).toBeNull();

      await pin();
      await unshare.execute(p(s, document.id));
      expect(await current()).toBeNull();
    });

    it('lists unshared documents without portal flags set', async () => {
      const s = await setupPortalOrg();
      const { v1 } = await linkNewDocument(s);
      const item = (
        await list.execute({
          organizationId: s.organization.id,
          customerId: s.customer.id,
          userId: s.user.id,
        })
      ).data[0];
      expect(item).toMatchObject({
        visibleInPortal: false,
        portalVersionId: null,
        latestVersionId: v1.id,
        portalOutdated: false,
      });
    });

    it('update-version rejects a document that is not shared', async () => {
      const s = await setupPortalOrg();
      const { document } = await linkNewDocument(s);
      await expect(
        updateVersion.execute(p(s, document.id)),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.customers.notSharedInPortal',
      });
    });

    it('update-version 404s for a member without department access (pin unchanged)', async () => {
      const s = await setupPortalOrg();
      const { document, v1 } = await linkNewDocument(s);
      await share.execute(p(s, document.id));
      await addDocumentVersion(s, document.id, 2);
      await restrictToOtherDepartment(s, document.id);

      await expect(
        updateVersion.execute(p(s, document.id)),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.notFound',
      });
      const link = await row(document.id, s.customer.id);
      expect(link?.portalVersionId).toBe(v1.id);
    });

    it('update-version requires the portal to be enabled', async () => {
      const s = await setupPortalOrg();
      const { document } = await linkNewDocument(s);
      await share.execute(p(s, document.id));
      await CustomerSettings.update(
        { portalEnabled: false },
        { where: { organizationId: s.organization.id } },
      );
      await expect(
        updateVersion.execute(p(s, document.id)),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.customers.portalInactive',
      });
    });
  });

  describe('unshare', () => {
    it('clears visibility and pinned version, even with the portal disabled', async () => {
      const s = await setupPortalOrg();
      const { document } = await linkNewDocument(s);
      await share.execute(p(s, document.id));
      await CustomerSettings.update(
        { portalEnabled: false },
        { where: { organizationId: s.organization.id } },
      );

      await unshare.execute(p(s, document.id));

      const link = await row(document.id, s.customer.id);
      expect(link?.visibleInPortal).toBe(false);
      expect(link?.portalVersionId).toBeNull();
    });

    it('404s for a document not linked to the customer', async () => {
      const s = await setupPortalOrg();
      const s2 = await setupPortalOrg();
      const { document } = await linkNewDocument(s2);
      await expect(unshare.execute(p(s, document.id))).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.notFound',
      });
    });
  });
});
