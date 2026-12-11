import {
  DeleteObjectCommand,
  HeadObjectCommand,
  PutObjectTaggingCommand,
} from '@aws-sdk/client-s3';
import { HttpException } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { createCustomer } from '../../../../tests/factories/customer.factory';
import { createCustomerDocumentRequest } from '../../../../tests/factories/customerDocumentRequest.factory';
import { createUser } from '../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../tests/factories/organizationMember.factory';
import { createDocumentFolder } from '../../../../tests/factories/documentFolder.factory';
import { createStorageFile } from '../../../../tests/factories/storageFile.factory';
import { createServiceFlow } from '../../../../tests/factories/service-flow.factory';
import { createServiceFlowStep } from '../../../../tests/factories/service-flow-step.factory';
import { createServiceFlowStepDocument } from '../../../../tests/factories/service-flow-step-document.factory';
import { createCustomerServiceFlow } from '../../../../tests/factories/customer-service-flow.factory';
import { createCustomerServiceFlowStep } from '../../../../tests/factories/customer-service-flow-step.factory';
import { generateUniqueEmail } from '../../../../tests/helpers/email';
import {
  fakeS3,
  grantPermission,
  SAMPLES,
  setupPortalRequest,
  uploadKey,
} from '../../../../tests/helpers/portal-requests';
import AuditLog from '../../../database/models/audit-log.model';
import Customer from '../../../database/models/customer.model';
import CustomerDocument from '../../../database/models/customer-document.model';
import CustomerDocumentRequest, {
  CustomerDocumentRequestStatus,
} from '../../../database/models/customer-document-request.model';
import CustomerDocumentRequestFile from '../../../database/models/customer-document-request-file.model';
import CustomerServiceFlowStepDocument from '../../../database/models/customer-service-flow-step-document.model';
import Document from '../../../database/models/document.model';
import DocumentFolder from '../../../database/models/document-folder.model';
import DocumentVersion from '../../../database/models/document-version.model';
import User from '../../../database/models/user.model';
import Notification from '../../../database/models/notification.model';
import StorageFile from '../../../database/models/storage-file.model';
import { NotificationType } from '../../../database/enums/notification-type.enum';
import { AuditService } from '../../audit/audit.service';
import { SecurityAlertService } from '../../audit/services/security-alert.service';
import { CreateDocumentUseCase } from '../../organizations/modules/documents/useCases/documents/create-document.useCase';
import { CreateFolderUseCase } from '../../organizations/modules/documents/useCases/folders/create-folder.useCase';
import { DocumentVersionCreatedPublisher } from '../../organizations/modules/documents/events/documentVersionCreated.publisher';
import { DocumentCreatedPublisher } from '../../organizations/modules/documents/events/documentCreated.publisher';
import { RecalculateDocumentDepartmentsPublisher } from '../../organizations/modules/documents/events/recalculate-document-departments.publisher';
import { RecalculateFolderDepartmentsPublisher } from '../../organizations/modules/documents/events/recalculate-folder-departments.publisher';
import { EnsureCustomerFolderUseCase } from '../../organizations/modules/customers/useCases/folders/ensure-customer-folder.useCase';
import { ApplyFolderTemplateUseCase } from '../../organizations/modules/customers/useCases/folders/apply-folder-template.useCase';
import { UniqueFolderCreatorService } from '../../organizations/modules/customers/services/unique-folder-creator.service';
import { CreateNotificationUseCase } from '../../organizations/modules/notifications/useCases/create-notification.useCase';
import { StorageQuotaService } from '../../storage/services/storage-quota.service';
import { SubmitPortalRequestUseCase } from './submit-portal-request.useCase';

const MAX_INT = 2_147_483_647; // storage_files.size is an INTEGER

describe('SubmitPortalRequestUseCase', () => {
  let module: TestingModule;
  let useCase: SubmitPortalRequestUseCase;
  const s3 = fakeS3();

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        SubmitPortalRequestUseCase,
        StorageQuotaService,
        EnsureCustomerFolderUseCase,
        UniqueFolderCreatorService,
        ApplyFolderTemplateUseCase,
        CreateFolderUseCase,
        RecalculateFolderDepartmentsPublisher,
        CreateDocumentUseCase,
        DocumentVersionCreatedPublisher,
        DocumentCreatedPublisher,
        RecalculateDocumentDepartmentsPublisher,
        CreateNotificationUseCase,
        AuditService,
        SecurityAlertService,
      ],
    })
      .overrideProvider('S3_CLIENT')
      .useValue({ send: s3.send })
      .compile();
    useCase = module.get(SubmitPortalRequestUseCase);
  });

  beforeEach(() => {
    s3.send.mockClear();
    s3.objects.clear();
  });

  afterEach(() => jest.restoreAllMocks());

  afterAll(async () => {
    await module.close();
  });

  type Setup = Awaited<ReturnType<typeof setupPortalRequest>>;
  const key = (s: Setup, ext = '.pdf', uuid?: string) =>
    uploadKey(s.organization.id, s.request.id, ext, uuid);
  const PNG_UUID = '9f0c2c47-5d1e-4b8e-9a51-0d6a4b3f1c22';

  /** Puts a PDF and a PNG as the browser would and returns the submit params. */
  const uploaded = (s: Setup) => {
    s3.put(key(s), SAMPLES.pdf, 'application/pdf');
    s3.put(key(s, '.png', PNG_UUID), SAMPLES.png, 'image/png');
    return {
      session: s.session,
      requestId: s.request.id,
      files: [
        { key: key(s), filename: 'Contrato social.pdf' },
        { key: key(s, '.png', PNG_UUID), filename: 'foto.png' },
      ],
    };
  };

  const rowsFor = async (s: Setup) => ({
    documents: await Document.scope('withDeleted').count({
      where: {
        organizationId: s.organization.id,
        createdByCustomerAccountId: s.account.id,
      },
    }),
    storageFiles: await StorageFile.count({
      where: { organizationId: s.organization.id, folder: 'portal-uploads' },
    }),
    requestFiles: await CustomerDocumentRequestFile.count({
      where: { requestId: s.request.id },
    }),
    status: (await CustomerDocumentRequest.findByPk(s.request.id))!.status,
  });
  const nothingCreated = {
    documents: 0,
    storageFiles: 0,
    requestFiles: 0,
    status: 'pending',
  };

  it('creates the documents in the target folder, attributed to the portal account, shared and pinned; submits the request', async () => {
    const s = await setupPortalRequest({ rejectionReason: 'Ilegível' });

    const params = uploaded(s);
    expect(await useCase.execute(params)).toEqual({ status: 'submitted' });

    // Committed objects are retagged so the pending-upload expiry skips them
    for (const f of params.files) {
      expect(s3.tagsOf(f.key)).toBe('portal-upload=committed');
    }

    const files = await CustomerDocumentRequestFile.findAll({
      where: { requestId: s.request.id },
      order: [['createdAt', 'ASC']],
    });
    expect(files).toHaveLength(2);
    const docs = await Document.findAll({
      where: { id: files.map((f) => f.documentId) },
    });
    expect(docs.map((d) => d.name).sort()).toEqual([
      'Contrato social.pdf',
      'foto.png',
    ]);
    for (const doc of docs) {
      expect(doc).toMatchObject({
        organizationId: s.organization.id,
        folderId: s.target.id,
        createdByUserId: null,
        createdByCustomerAccountId: s.account.id,
      });
      const file = files.find((f) => f.documentId === doc.id)!;
      const version = await DocumentVersion.findByPk(file.versionId);
      expect(version).toMatchObject({
        documentId: doc.id,
        versionNumber: 1,
        uploadedByUserId: null,
        uploadedByCustomerAccountId: s.account.id,
      });
      const storage = await StorageFile.findByPk(version!.storageFileId);
      expect(storage).toMatchObject({
        organizationId: s.organization.id,
        folder: 'portal-uploads',
        uploadedBy: null,
        originalFilename: doc.name,
      });
      const link = await CustomerDocument.findOne({
        where: { documentId: doc.id, customerId: s.customer.id },
      });
      expect(link).toMatchObject({
        visibleInPortal: true,
        portalVersionId: version!.id,
        linkedByMemberId: s.member.id,
        sharedAt: expect.any(Date),
      });
    }
    const pdf = await StorageFile.findOne({ where: { key: key(s) } });
    expect(pdf).toMatchObject({
      mimeType: 'application/pdf',
      size: SAMPLES.pdf.length,
    });

    const request = await CustomerDocumentRequest.findByPk(s.request.id);
    expect(request).toMatchObject({
      status: 'submitted',
      submittedAt: expect.any(Date),
      rejectionReason: null,
    });

    const audit = await AuditLog.findOne({
      where: {
        organizationId: s.organization.id,
        customerAccountId: s.account.id,
      },
    });
    expect(audit).toMatchObject({
      resourceType: 'customer',
      resourceId: s.customer.id,
      userId: null,
      memberId: null,
    });
    expect(audit!.metadata.details).toMatchObject({
      documentRequest: 'submitted',
      requestId: s.request.id,
    });
  });

  it('notifies, once, only the active members holding customers.portal_share', async () => {
    const s = await setupPortalRequest();
    const member = async (isActive = true) =>
      createOrganizationMember({
        data: {
          organizationId: s.organization.id,
          userId: (
            await createUser({ data: { email: generateUniqueEmail('m') } })
          ).id,
          isActive,
        },
      });
    const sharer = await member();
    await grantPermission(sharer, 'customers.portal_share');
    const inactive = await member(false);
    await grantPermission(inactive, 'customers.portal_share');
    const reader = await member();
    await grantPermission(reader, 'customers.read');

    await useCase.execute(uploaded(s));

    const notifications = await Notification.findAll({
      where: { organizationId: s.organization.id },
    });
    expect(notifications.map((n) => n.targetMemberId).sort()).toEqual(
      [s.member.id, sharer.id].sort(),
    );
    const submittedAt = (await CustomerDocumentRequest.findByPk(
      s.request.id,
    ))!.submittedAt!.toISOString();
    for (const n of notifications) {
      expect(n).toMatchObject({
        type: NotificationType.DOCUMENT_REQUEST_SUBMITTED,
        dedupKey: `request-submitted:${s.request.id}:${submittedAt}:${n.targetMemberId}`,
        title: 'Documento enviado pelo cliente',
        messageKey: 'notifications.portal.documentUploaded',
        messageParams: {
          customerName: expect.any(String),
          documentTitle: expect.any(String),
        },
      });
      expect(n.description).toBe(
        `${(n.messageParams as any).customerName} enviou "${(n.messageParams as any).documentTitle}" pelo portal.`,
      );
      expect(n.metadata).toMatchObject({
        customerId: s.customer.id,
        requestId: s.request.id,
      });
    }
  });

  it('renders the upload notification in the recipient language', async () => {
    const s = await setupPortalRequest();
    await User.update({ language: 'en' }, { where: { id: s.member.userId } });

    await useCase.execute(uploaded(s));

    const n = await Notification.findOne({
      where: { organizationId: s.organization.id },
    });
    expect(n).toMatchObject({
      title: 'Document sent by the client',
      messageKey: 'notifications.portal.documentUploaded',
    });
    expect(n!.description).toMatch(/ sent ".+" through the portal\.$/);
  });

  it('a notification failure does not undo the committed submission', async () => {
    const s = await setupPortalRequest();
    jest
      .spyOn(module.get(CreateNotificationUseCase), 'execute')
      .mockRejectedValue(new Error('notifications down'));

    await expect(useCase.execute(uploaded(s))).resolves.toEqual({
      status: 'submitted',
    });
    expect((await rowsFor(s)).status).toBe('submitted');
  });

  describe('filenames', () => {
    const TXT_UUID = '0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d';
    it.each<[string, string, string]>([
      ['x.js', '.txt', 'x.txt'],
      ['Nota fiscal.pdf.js', '.txt', 'Nota fiscal.pdf.txt'],
      ['Nota fiscal.pdf.hta', '.pdf', 'Nota fiscal.pdf'],
      ['extrato.pdf', '.pdf', 'extrato.pdf'],
      ['EXTRATO.PDF', '.pdf', 'EXTRATO.pdf'],
      ['../../a.pdf', '.pdf', 'a.pdf'],
      ['..\\..\\b.pdf', '.pdf', 'b.pdf'],
      ['pagina.html', '.txt', 'pagina.txt'],
      ['relatorio 2024', '.txt', 'relatorio 2024.txt'],
      ['  \u0000a\u001fb\u007f.pdf  ', '.pdf', 'ab.pdf'],
      ['..', '.pdf', 'arquivo.pdf'],
      ['.js', '.txt', 'arquivo.txt'],
    ])('%j on a %s key is stored as %j', async (filename, ext, expected) => {
      const s = await setupPortalRequest();
      const k = key(s, ext, TXT_UUID);
      if (ext === '.txt') s3.put(k, Buffer.from('a,b\n1,2\n'), 'text/plain');
      else s3.put(k, SAMPLES.pdf, 'application/pdf');

      await useCase.execute({
        session: s.session,
        requestId: s.request.id,
        files: [{ key: k, filename }],
      });

      const storage = await StorageFile.findOne({ where: { key: k } });
      expect(storage!.originalFilename).toBe(expected);
      const doc = await Document.findOne({
        where: { createdByCustomerAccountId: s.account.id },
      });
      expect(doc!.name).toBe(expected);
    });

    it('caps a very long name, keeping the extension', async () => {
      const s = await setupPortalRequest();
      const k = key(s, '.pdf', TXT_UUID);
      s3.put(k, SAMPLES.pdf, 'application/pdf');
      await useCase.execute({
        session: s.session,
        requestId: s.request.id,
        files: [{ key: k, filename: `${'a'.repeat(500)}.pdf` }],
      });
      const storage = await StorageFile.findOne({ where: { key: k } });
      expect(storage!.originalFilename).toBe(`${'a'.repeat(200)}.pdf`);
    });
  });

  describe('keys', () => {
    type KeySetup = Setup & { otherRequestId: string; otherOrgId: string };
    it.each<[string, (s: KeySetup) => string]>([
      [
        'another request',
        (s) => uploadKey(s.organization.id, s.otherRequestId),
      ],
      ['another organization', (s) => uploadKey(s.otherOrgId, s.request.id)],
      [
        'a key outside portal-uploads',
        (s: Setup) =>
          `documents/${s.organization.id}/${s.request.id}/3b241101-e2bb-4255-8caf-4136c566a962.pdf`,
      ],
      ['path traversal', (s: Setup) => `${key(s)}/../../x.pdf`],
      [
        'a non-uuid name',
        (s: Setup) =>
          `portal-uploads/${s.organization.id}/${s.request.id}/contrato.pdf`,
      ],
      ['an extension not in the table', (s: Setup) => key(s, '.exe')],
    ])(
      '%s → 400 "Arquivo inválido", nothing created, nothing touched',
      async (_, keyOf) => {
        const base = await setupPortalRequest();
        const b = await setupPortalRequest();
        const otherRequest = await createCustomerDocumentRequest({
          organizationId: base.organization.id,
          customerId: base.customer.id,
        });
        const s = Object.assign(base, {
          otherRequestId: otherRequest.id,
          otherOrgId: b.organization.id,
        });
        const params = uploaded(s);
        const bad = keyOf(s);
        s3.put(bad, SAMPLES.pdf, 'application/pdf');
        params.files.push({ key: bad, filename: 'x.pdf' });

        await expect(useCase.execute(params)).rejects.toMatchObject({
          status: 400,
          code: 'errors.portal.requests.invalidFile',
        });
        expect(await rowsFor(s)).toEqual(nothingCreated);
        expect(s3.send).not.toHaveBeenCalled();
        expect(s3.objects.has(bad)).toBe(true);
      },
    );

    it('the same key twice in one submission → 400', async () => {
      const s = await setupPortalRequest();
      const params = uploaded(s);
      params.files.push({ ...params.files[0] });
      await expect(useCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.portal.requests.invalidFile',
      });
      expect(await rowsFor(s)).toEqual(nothingCreated);
    });

    it('a key already recorded as a file → 400', async () => {
      const s = await setupPortalRequest();
      const params = uploaded(s);
      await createStorageFile({
        data: { organizationId: s.organization.id, key: params.files[0].key },
      });
      await expect(useCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.portal.requests.invalidFile',
      });
    });

    it('an object that was never uploaded → 400', async () => {
      const s = await setupPortalRequest();
      const params = uploaded(s);
      s3.objects.delete(params.files[1].key);
      await expect(useCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.portal.requests.invalidFile',
      });
      expect(await rowsFor(s)).toEqual(nothingCreated);
    });

    it('more than 20 files → 400', async () => {
      const s = await setupPortalRequest();
      const files = Array.from({ length: 21 }, (_, i) => ({
        key: key(
          s,
          '.pdf',
          `3b241101-e2bb-4255-8caf-${String(i).padStart(12, '0')}`,
        ),
        filename: `${i}.pdf`,
      }));
      await expect(
        useCase.execute({ session: s.session, requestId: s.request.id, files }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.portal.requests.fileCount',
        params: { max: 20 },
      });
    });
  });

  describe('content', () => {
    const mismatch = async (
      body: Buffer,
      storedType: string,
      ext = '.pdf',
      size?: number,
    ) => {
      const s = await setupPortalRequest();
      const params = uploaded(s);
      const bad = key(s, ext, 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee');
      s3.put(bad, body, storedType, size);
      params.files.push({ key: bad, filename: 'nota.pdf' });
      const result = useCase.execute(params);
      return { s, bad, result };
    };

    it('PNG bytes declared as PDF → 400, the object is deleted, nothing created', async () => {
      const { s, bad, result } = await mismatch(SAMPLES.png, 'application/pdf');
      await expect(result).rejects.toMatchObject({
        status: 400,
        code: 'errors.portal.requests.contentMismatch',
        params: { filename: 'nota.pdf' },
      });
      expect(s3.objects.has(bad)).toBe(false);
      expect(
        s3.send.mock.calls.some(
          ([c]) => c instanceof DeleteObjectCommand && c.input.Key === bad,
        ),
      ).toBe(true);
      expect(await rowsFor(s)).toEqual(nothingCreated);
    });

    it('a Windows executable renamed .pdf → 400 and deleted', async () => {
      const { s, bad, result } = await mismatch(SAMPLES.exe, 'application/pdf');
      await expect(result).rejects.toMatchObject({
        status: 400,
        code: 'errors.portal.requests.contentMismatch',
        params: { filename: 'nota.pdf' },
      });
      expect(s3.objects.has(bad)).toBe(false);
      expect(await rowsFor(s)).toEqual(nothingCreated);
    });

    it('a stored type that differs from the one the key was signed for → 400 and deleted', async () => {
      const { bad, result } = await mismatch(SAMPLES.png, 'image/png', '.pdf');
      await expect(result).rejects.toMatchObject({
        status: 400,
        code: 'errors.portal.requests.contentMismatch',
        params: { filename: 'nota.pdf' },
      });
      expect(s3.objects.has(bad)).toBe(false);
    });

    it('an empty object → 400 and deleted', async () => {
      const { bad, result } = await mismatch(
        Buffer.alloc(0),
        'application/pdf',
      );
      await expect(result).rejects.toMatchObject({
        status: 400,
        code: 'errors.portal.requests.contentMismatch',
        params: { filename: 'nota.pdf' },
      });
      expect(s3.objects.has(bad)).toBe(false);
    });

    it('an object larger than 50 MB → 400 and deleted', async () => {
      const { s, bad, result } = await mismatch(
        SAMPLES.pdf,
        'application/pdf',
        '.pdf',
        60 * 1024 * 1024,
      );
      await expect(result).rejects.toMatchObject({
        status: 400,
        code: 'errors.portal.requests.uploadTooLarge',
        params: { mb: 60, maxMb: 50 },
      });
      expect(s3.objects.has(bad)).toBe(false);
      expect(await rowsFor(s)).toEqual(nothingCreated);
    });

    it('reads only the first 4 KB of each object', async () => {
      const s = await setupPortalRequest();
      await useCase.execute(uploaded(s));
      const ranges = s3.send.mock.calls
        .map(([c]) => (c as any).input?.Range)
        .filter(Boolean);
      expect(ranges).toEqual(['bytes=0-4095', 'bytes=0-4095']);
      expect(
        s3.send.mock.calls.filter(([c]) => c instanceof HeadObjectCommand),
      ).toHaveLength(2);
    });
  });

  describe('destination', () => {
    it('a trashed target folder → the client folder root', async () => {
      const s = await setupPortalRequest();
      await s.target.update({ deletedAt: new Date() });

      await useCase.execute(uploaded(s));

      const docs = await Document.findAll({
        where: { createdByCustomerAccountId: s.account.id },
      });
      expect(docs.map((d) => d.folderId)).toEqual([
        s.clientFolder.id,
        s.clientFolder.id,
      ]);
    });

    it("a target folder moved under another client's folder → this client's folder root", async () => {
      const s = await setupPortalRequest();
      const otherClient = await createDocumentFolder({
        data: {
          organizationId: s.organization.id,
          name: 'Outro Cliente',
          parentFolderId: s.clients.id,
          createdByUserId: s.user.id,
        },
      });
      await s.target.update({ parentFolderId: otherClient.id });

      await useCase.execute(uploaded(s));

      const docs = await Document.findAll({
        where: { createdByCustomerAccountId: s.account.id },
      });
      expect(docs.map((d) => d.folderId)).toEqual([
        s.clientFolder.id,
        s.clientFolder.id,
      ]);
    });

    it('creates the missing client folder, attributed to the portal account', async () => {
      const s = await setupPortalRequest({ targetFolderId: null });
      await Customer.update(
        { folderId: null },
        { where: { id: s.customer.id } },
      );

      await useCase.execute(uploaded(s));

      const customer = await Customer.findByPk(s.customer.id);
      expect(customer!.folderId).not.toBe(s.clientFolder.id);
      const folder = await DocumentFolder.findByPk(customer!.folderId!);
      expect(folder).toMatchObject({
        parentFolderId: s.clients.id,
        createdByUserId: null,
        createdByCustomerAccountId: s.account.id,
      });
      const docs = await Document.findAll({
        where: { createdByCustomerAccountId: s.account.id },
      });
      expect(docs.every((d) => d.folderId === folder!.id)).toBe(true);
    });

    it('the configured clients folder is gone: falls back to the organization root, no firm-side message', async () => {
      const s = await setupPortalRequest({ targetFolderId: null });
      await Customer.update(
        { folderId: null },
        { where: { id: s.customer.id } },
      );
      await s.clients.update({ deletedAt: new Date() });

      await expect(useCase.execute(uploaded(s))).resolves.toEqual({
        status: 'submitted',
      });

      const docs = await Document.findAll({
        where: { createdByCustomerAccountId: s.account.id },
      });
      expect(docs).toHaveLength(2);
      expect(docs.every((d) => d.folderId === null)).toBe(true);
    });

    it('links the first file to the serviço step when the request is tied to one', async () => {
      const s = await setupPortalRequest();
      const flow = await createServiceFlow({
        data: {
          organizationId: s.organization.id,
          createdByMemberId: s.member.id,
        },
      });
      const step = await createServiceFlowStep({
        data: { serviceFlowId: flow.id, createdByMemberId: s.member.id },
      });
      const expected = await createServiceFlowStepDocument({
        data: { stepId: step.id, name: 'RG', createdByMemberId: s.member.id },
      });
      const cFlow = await createCustomerServiceFlow({
        data: {
          customerId: s.customer.id,
          serviceFlowId: flow.id,
          name: 'Abertura',
        },
      });
      const cStep = await createCustomerServiceFlowStep({
        data: { customerServiceFlowId: cFlow.id, serviceFlowStepId: step.id },
      });
      await s.request.update({
        customerServiceFlowId: cFlow.id,
        customerServiceFlowStepId: cStep.id,
        serviceFlowStepDocumentId: expected.id,
      });

      await useCase.execute(uploaded(s));

      const links = await CustomerServiceFlowStepDocument.findAll({
        where: { customerServiceFlowStepId: cStep.id },
      });
      expect(links).toHaveLength(1);
      const first = await CustomerDocumentRequestFile.findOne({
        where: { requestId: s.request.id, documentId: links[0].documentId },
      });
      expect(first).not.toBeNull();
      expect(links[0]).toMatchObject({
        serviceFlowStepDocumentId: expected.id,
        versionId: first!.versionId,
      });
    });
  });

  describe('request state and scope', () => {
    it.each([
      CustomerDocumentRequestStatus.SUBMITTED,
      CustomerDocumentRequestStatus.ACCEPTED,
    ])('a %s request → 409, nothing created', async (status) => {
      const s = await setupPortalRequest({ status });
      await expect(useCase.execute(uploaded(s))).rejects.toMatchObject({
        status: 409,
        code: 'errors.portal.requests.notAwaitingAction',
      });
      expect((await rowsFor(s)).documents).toBe(0);
    });

    it('a cancelled request → 404', async () => {
      const s = await setupPortalRequest({
        status: CustomerDocumentRequestStatus.CANCELLED,
      });
      await expect(useCase.execute(uploaded(s))).rejects.toMatchObject({
        status: 404,
        code: 'errors.portal.requests.requestNotFound',
      });
    });

    it("another client's request → 404, even with keys for that request", async () => {
      const s = await setupPortalRequest();
      const sibling = await createCustomer({
        data: {
          organizationId: s.organization.id,
          name: 'Outro',
          document: '11222333000181',
          createdByMemberId: s.member.id,
        },
      });
      const other = await createCustomerDocumentRequest({
        organizationId: s.organization.id,
        customerId: sibling.id,
      });
      const otherKey = uploadKey(s.organization.id, other.id);
      s3.put(otherKey, SAMPLES.pdf, 'application/pdf');

      await expect(
        useCase.execute({
          session: s.session,
          requestId: other.id,
          files: [{ key: otherKey, filename: 'a.pdf' }],
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.portal.requests.requestNotFound',
      });
      expect(
        await CustomerDocumentRequestFile.count({
          where: { requestId: other.id },
        }),
      ).toBe(0);
    });

    it('a tagging failure rolls everything back', async () => {
      const s = await setupPortalRequest();
      const params = uploaded(s);
      const real = s3.send.getMockImplementation()!;
      s3.send.mockImplementation(async (command: unknown) => {
        if (command instanceof PutObjectTaggingCommand) {
          throw new Error('S3 unavailable');
        }
        return real(command);
      });

      try {
        await expect(useCase.execute(params)).rejects.toThrow('S3 unavailable');
        expect(await rowsFor(s)).toEqual(nothingCreated);
      } finally {
        s3.send.mockImplementation(real);
      }
    });

    it('a request without any member to record is an internal error, not a client-facing 4xx', async () => {
      const s = await setupPortalRequest({ createdByMemberId: null });
      const error = await useCase.execute(uploaded(s)).catch((e) => e);
      expect(error).toBeInstanceOf(Error);
      expect(error).not.toBeInstanceOf(HttpException);
      expect(await rowsFor(s)).toEqual(nothingCreated);
    });

    it('storage quota exceeded → neutral 400 (no firm billing), nothing created, the firm is notified', async () => {
      const s = await setupPortalRequest();
      // 20 bytes under the 40 GiB trial limit
      for (let i = 0; i < 20; i++)
        await createStorageFile({
          data: { organizationId: s.organization.id, size: MAX_INT },
        });

      const params = uploaded(s);
      const error = await useCase.execute(params).catch((e) => e);
      expect(error).toMatchObject({
        status: 400,
        code: 'errors.portal.requests.storageBlocked',
      });
      const body = JSON.stringify(error.getResponse());
      expect(body).not.toMatch(/40GB|trial|assinatura/i);
      expect(await rowsFor(s)).toEqual(nothingCreated);
      // Not committed: left pending for the expiry rule
      for (const f of params.files) {
        expect(s3.tagsOf(f.key)).toBe('portal-upload=pending');
      }

      const notifications = await Notification.findAll({
        where: { organizationId: s.organization.id },
      });
      expect(notifications.map((n) => n.targetMemberId)).toEqual([s.member.id]);
      expect(notifications[0]).toMatchObject({
        type: NotificationType.SYSTEM_ANNOUNCEMENT,
        title: 'Envio do cliente bloqueado',
        description:
          'Um cliente tentou enviar documentos, mas o limite de armazenamento foi atingido.',
        messageKey: 'notifications.portal.uploadBlocked',
      });
      expect(notifications[0].metadata).toMatchObject({
        customerId: s.customer.id,
        requestId: s.request.id,
      });
    });
  });
});
