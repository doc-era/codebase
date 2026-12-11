import { INestApplication, ValidationPipe } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../tests/mocks/email.mockModule';
import { createExternalSigner } from '../../../../tests/helpers/signature-request';
import { setupPortalOrg } from '../../../../tests/helpers/portal';
import { createDocument } from '../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../tests/factories/documentVersion.factory';
import { createSignatureRequest } from '../../../../tests/factories/signature-request.factory';
import { createClientSigner } from '../../../../tests/helpers/portal-signer';
import { createStorageFile } from '../../../../tests/factories/storageFile.factory';
import CustomerAccount from '../../../database/models/customer-account.model';
import CustomerDocument from '../../../database/models/customer-document.model';
import { SignedDocumentVersion } from '../../../database/models/signed-document-version.model';
import {
  SignatureRequest,
  SignatureRequestStatus,
  SignatureFlowType,
} from '../../../database/models/signature-request.model';
import {
  SignatureRequestSigner,
  SignerStatus,
} from '../../../database/models/signature-request-signer.model';
import DocumentVersion from '../../../database/models/document-version.model';
import AuditLog from '../../../database/models/audit-log.model';
import Document from '../../../database/models/document.model';
import User from '../../../database/models/user.model';
import { signPortalAccessToken } from '../../../shared/auth/jwt-config';
import { EmailModule } from '../../email/email.module';
import { GetSignedUrlUseCase } from '../../storage/useCases/getSignedUrl.useCase';
import { AllExceptionsFilter } from '../../../shared/filters/all-exceptions.filter';
import { I18nService } from '../../../shared/i18n/i18n.service';
import { PortalModule } from '../portal.module';

jest.setTimeout(60_000);

describe('PortalSignaturesController (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;
  const signedUrl = jest.fn(async ({ storageFileId, disposition }) => ({
    url: `https://files.test/${storageFileId}?d=${disposition}`,
    expiresIn: 900,
  }));

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [PortalModule, MockEmailModule],
    })
      .overrideModule(EmailModule)
      .useModule(MockEmailModule)
      .overrideProvider(GetSignedUrlUseCase)
      .useValue({ execute: signedUrl })
      .compile();
    app = module.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(
      new AllExceptionsFilter(
        { log: jest.fn() } as any,
        { memberId: jest.fn() } as any,
        module.get(I18nService),
      ),
    );
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await app.init();
  });

  beforeEach(() => signedUrl.mockClear());

  afterAll(async () => {
    await app.close();
    await module.close();
  });

  /** The portal client of a signer created by createClientSigner. */
  async function clientOf(
    c: Awaited<ReturnType<typeof createClientSigner>>,
    organizationId: string,
  ) {
    const account = await CustomerAccount.findOne({
      where: { customerId: c.customer.id },
    });
    const cookie = `de_portal_at=${signPortalAccessToken({
      sub: account!.id,
      org: organizationId,
      cust: c.customer.id,
    })}`;
    const get = (path: string) =>
      request(app.getHttpServer())
        .get(path)
        .set('X-Portal-Slug', c.slug)
        .set('Cookie', cookie);
    const post = (path: string, body: object) =>
      request(app.getHttpServer())
        .post(path)
        .set('X-Portal-Slug', c.slug)
        .set('Cookie', cookie)
        .send(body);
    return { get, post };
  }

  /** A request on a document of a fresh portal-enabled organization. */
  async function createSignatureRequestScenario({
    request = {},
    organizationId,
  }: {
    request?: Partial<SignatureRequest['dataValues']>;
    organizationId?: string;
  } = {}) {
    const o = await setupPortalOrg();
    const orgId = organizationId ?? o.organization.id;
    const storageFile = await createStorageFile({
      data: { originalFilename: 'test.pdf' },
    });
    const document = await createDocument({
      data: {
        organizationId: orgId,
        name: 'Test Document',
        createdByUserId: o.user.id,
      },
    });
    const version = await createDocumentVersion({
      data: {
        documentId: document.id,
        versionNumber: 1,
        storageFileId: storageFile.id,
        uploadedByUserId: o.user.id,
      },
    });
    return createSignatureRequest({
      data: {
        organizationId: orgId,
        documentId: document.id,
        documentVersionId: version.id,
        requestedByUserId: o.user.id,
        ...request,
      },
    });
  }

  async function scenario(data: Partial<SignatureRequest['dataValues']> = {}) {
    const req = await createSignatureRequestScenario({ request: data });
    const c = await createClientSigner(req);
    const client = await clientOf(c, req.organizationId);
    return { req, c, client };
  }

  /** The document shared with (or hidden from) the client, as Documentos does. */
  async function shareWithClient(
    req: SignatureRequest,
    c: Awaited<ReturnType<typeof createClientSigner>>,
    visibleInPortal = true,
  ) {
    const values = {
      visibleInPortal,
      sharedAt: visibleInPortal ? new Date() : null,
    };
    const where = { customerId: c.customer.id, documentId: req.documentId };
    const [updated] = await CustomerDocument.update(values, { where });
    if (updated === 0) {
      await CustomerDocument.create({
        ...where,
        ...values,
        linkedByMemberId: c.customer.createdByMemberId,
      } as any);
    }
  }

  /** Completes the request with a generated signed PDF. */
  async function completeWithSignedCopy(
    req: SignatureRequest,
    c: Awaited<ReturnType<typeof createClientSigner>>,
  ) {
    const signedFile = await createStorageFile({
      data: { originalFilename: 'signed.pdf' },
    });
    await SignedDocumentVersion.create({
      signatureRequestId: req.id,
      documentId: req.documentId,
      originalVersionId: req.documentVersionId,
      storageFileId: signedFile.id,
      documentHash: 'a'.repeat(64),
      visualDocumentHash: 'b'.repeat(64),
      hashAlgorithm: 'SHA-256',
      signaturesCount: 1,
      metadata: null,
    } as any);
    await req.update({ status: SignatureRequestStatus.COMPLETED });
    await c.signer.update({
      status: SignerStatus.SIGNED,
      signedAt: new Date(),
    });
    return signedFile;
  }

  it.each([
    ['GET', '/portal/signatures'],
    ['GET', '/portal/signatures/3b241101-e2bb-4255-8caf-4136c566a962'],
    ['GET', '/portal/signatures/3b241101-e2bb-4255-8caf-4136c566a962/file'],
    ['POST', '/portal/signatures/3b241101-e2bb-4255-8caf-4136c566a962/decline'],
  ])('%s %s requires a portal session', async (method, path) => {
    const { c } = await scenario();
    const r = request(app.getHttpServer());
    const res = await (method === 'GET' ? r.get(path) : r.post(path))
      .set('X-Portal-Slug', c.slug)
      .send({});
    expect(res.status).toBe(401);
  });

  it('lists the client signatures with the documented shape', async () => {
    const { req, c, client } = await scenario({ message: 'Assine, por favor' });
    const requester = await User.findByPk(req.requestedByUserId);

    const res = await client.get('/portal/signatures');

    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([
      {
        signerId: c.signer.id,
        requestId: req.id,
        documentName: 'Test Document',
        requestedBy: `${requester!.firstName} ${requester!.lastName}`,
        message: 'Assine, por favor',
        status: 'pending',
        createdAt: expect.any(String),
        expiresAt: expect.any(String),
        signedAt: null,
        canSignNow: true,
        signedCopyAvailable: false,
        requestCompleted: false,
      },
    ]);
  });

  it('lists pending first, then signed; hides declined signers and cancelled/expired requests', async () => {
    const { req, c, client } = await scenario();
    const mk = async (
      requestData: Partial<SignatureRequest['dataValues']>,
      signerData: Partial<SignatureRequestSigner['dataValues']>,
    ) => {
      const r = await createSignatureRequestScenario({
        request: requestData,
        organizationId: req.organizationId,
      });
      return createExternalSigner(r, {
        customerId: c.customer.id,
        ...signerData,
      });
    };
    const signed = await mk(
      { status: SignatureRequestStatus.COMPLETED },
      { status: SignerStatus.SIGNED, signedAt: new Date() },
    );
    await mk({}, { status: SignerStatus.DECLINED, declinedAt: new Date() });
    await mk({ status: SignatureRequestStatus.CANCELLED }, {});
    await mk({ status: SignatureRequestStatus.EXPIRED }, {});

    const res = await client.get('/portal/signatures');

    expect(res.body.items.map((i: any) => [i.signerId, i.status])).toEqual([
      [c.signer.id, 'pending'],
      [signed.id, 'signed'],
    ]);
    expect(res.body.items[1].canSignNow).toBe(false);
  });

  it('canSignNow follows the order of a sequential flow', async () => {
    const { req, c, client } = await scenario({
      flowType: SignatureFlowType.SEQUENTIAL,
    });
    await c.signer.update({ order: 2 });
    const first = await createExternalSigner(req, { order: 1 });

    let res = await client.get('/portal/signatures');
    expect(res.body.items[0].canSignNow).toBe(false);

    await first.update({ status: SignerStatus.SIGNED, signedAt: new Date() });
    res = await client.get('/portal/signatures');
    expect(res.body.items[0].canSignNow).toBe(true);
  });

  it('does not list another client or another organization signer (isolation)', async () => {
    const mine = await scenario();
    const sibling = await createClientSigner(mine.req); // same org, other client
    const other = await scenario(); // other org

    const res = await mine.client.get('/portal/signatures');

    expect(res.body.items.map((i: any) => i.signerId)).toEqual([
      mine.c.signer.id,
    ]);
    expect(JSON.stringify(res.body)).not.toContain(sibling.signer.id);
    expect(JSON.stringify(res.body)).not.toContain(other.c.signer.id);
  });

  it('views a signature with flowType and biometricVerified', async () => {
    const { c, client } = await scenario();

    const res = await client.get(`/portal/signatures/${c.signer.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      signerId: c.signer.id,
      flowType: 'parallel',
      biometricVerified: false,
      canSignNow: true,
    });
  });

  it('404 "Assinatura não encontrada" for another client, another org and an untied signer, on view, file and decline', async () => {
    const mine = await scenario();
    const sibling = await createClientSigner(mine.req);
    const other = await scenario();
    const untied = await createExternalSigner(mine.req);

    for (const id of [sibling.signer.id, other.c.signer.id, untied.id]) {
      for (const res of [
        await mine.client.get(`/portal/signatures/${id}`),
        await mine.client.get(`/portal/signatures/${id}/file`),
        await mine.client.post(`/portal/signatures/${id}/decline`, {
          reason: 'x',
        }),
      ]) {
        expect(res.status).toBe(404);
        expect(res.body.code).toBe(
          'errors.portal.signatures.signatureNotFound',
        );
      }
      expect((await SignatureRequestSigner.findByPk(id))!.status).toBe(
        SignerStatus.PENDING,
      );
    }
    expect(signedUrl).not.toHaveBeenCalled();
    expect(
      await AuditLog.count({
        where: { resourceId: mine.req.id, action: 'decline' },
      }),
    ).toBe(0);
  });

  it('a malformed signer id is refused with 400 (ParseUUIDPipe)', async () => {
    const { client } = await scenario();
    expect((await client.get('/portal/signatures/nope')).status).toBe(400);
  });

  it('404 on view for a declined signer or a cancelled request', async () => {
    const { req, c, client } = await scenario();
    await req.update({ status: SignatureRequestStatus.CANCELLED });
    expect((await client.get(`/portal/signatures/${c.signer.id}`)).status).toBe(
      404,
    );
    await req.update({ status: SignatureRequestStatus.PENDING });
    await c.signer.update({ status: SignerStatus.DECLINED });
    expect(
      (await client.get(`/portal/signatures/${c.signer.id}/file`)).status,
    ).toBe(404);
  });

  it('file: presigned URL of the original version, then of the signed version once completed', async () => {
    const { req, c, client } = await scenario();
    const original = await DocumentVersion.findByPk(req.documentVersionId);

    const res = await client.get(`/portal/signatures/${c.signer.id}/file`);
    expect(res.status).toBe(200);
    expect(res.body.expiresIn).toBe(900);
    expect(signedUrl).toHaveBeenCalledWith({
      storageFileId: original!.storageFileId,
      disposition: 'inline',
    });

    // Completed: the signed copy is shared with the client signer (Documentos)
    await shareWithClient(req, c);
    const signedFile = await completeWithSignedCopy(req, c);

    signedUrl.mockClear();
    await client.get(`/portal/signatures/${c.signer.id}/file`).expect(200);
    expect(signedUrl).toHaveBeenCalledWith({
      storageFileId: signedFile.id,
      disposition: 'inline',
    });

    signedUrl.mockClear();
    await client
      .get(`/portal/signatures/${c.signer.id}/file?disposition=attachment`)
      .expect(200);
    expect(signedUrl).toHaveBeenCalledWith({
      storageFileId: signedFile.id,
      disposition: 'attachment',
    });
    await client
      .get(`/portal/signatures/${c.signer.id}/file?disposition=evil`)
      .expect(400);

    // The list and the view say the signed copy is available
    const list = await client.get('/portal/signatures');
    expect(list.body.items[0].signedCopyAvailable).toBe(true);
    const view = await client.get(`/portal/signatures/${c.signer.id}`);
    expect(view.body.signedCopyAvailable).toBe(true);
  });

  it('completed: unsharing the document from the client hides the signed copy (file 404, signedCopyAvailable false)', async () => {
    const { req, c, client } = await scenario();
    await shareWithClient(req, c);
    await completeWithSignedCopy(req, c);
    await client.get(`/portal/signatures/${c.signer.id}/file`).expect(200);

    await shareWithClient(req, c, false);
    signedUrl.mockClear();

    const file = await client.get(`/portal/signatures/${c.signer.id}/file`);
    expect(file.status).toBe(404);
    expect(file.body.code).toBe('errors.portal.signatures.signatureNotFound');
    expect(signedUrl).not.toHaveBeenCalled();
    // Still listed (the client did sign), without the copy
    const list = await client.get('/portal/signatures');
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0].signedCopyAvailable).toBe(false);
    expect(list.body.items[0].requestCompleted).toBe(true);
    const view = await client.get(`/portal/signatures/${c.signer.id}`);
    expect(view.status).toBe(200);
    expect(view.body.signedCopyAvailable).toBe(false);
  });

  it('completed but never shared with the client: file 404, signedCopyAvailable false', async () => {
    const { req, c, client } = await scenario();
    await completeWithSignedCopy(req, c);

    const file = await client.get(`/portal/signatures/${c.signer.id}/file`);
    expect(file.status).toBe(404);
    expect(file.body.code).toBe('errors.portal.signatures.signatureNotFound');
    const list = await client.get('/portal/signatures');
    expect(list.body.items[0].signedCopyAvailable).toBe(false);
  });

  it('pending: the original is served whether or not the document is shared', async () => {
    const { req, c, client } = await scenario();
    await shareWithClient(req, c, false);
    await client.get(`/portal/signatures/${c.signer.id}/file`).expect(200);
  });

  it('signedCopyAvailable is false while the request is not completed, or completed without a generated PDF', async () => {
    const { req, c, client } = await scenario();
    await c.signer.update({
      status: SignerStatus.SIGNED,
      signedAt: new Date(),
    });
    await req.update({ status: SignatureRequestStatus.IN_PROGRESS });
    let list = await client.get('/portal/signatures');
    expect(list.body.items[0].status).toBe('signed');
    expect(list.body.items[0].signedCopyAvailable).toBe(false);

    await req.update({ status: SignatureRequestStatus.COMPLETED });
    list = await client.get('/portal/signatures');
    expect(list.body.items[0].signedCopyAvailable).toBe(false);
    expect(list.body.items[0].requestCompleted).toBe(true);
    const view = await client.get(`/portal/signatures/${c.signer.id}`);
    expect(view.body.signedCopyAvailable).toBe(false);
  });

  it('declines with a reason; a second decline is 404 (declined signers are no longer visible)', async () => {
    const { req, c, client } = await scenario();

    const res = await client.post(`/portal/signatures/${c.signer.id}/decline`, {
      reason: 'Não concordo',
    });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      signerId: c.signer.id,
      status: 'declined',
      declineReason: 'Não concordo',
    });
    const row = await SignatureRequestSigner.findByPk(c.signer.id);
    expect(row!.status).toBe(SignerStatus.DECLINED);
    const account = await CustomerAccount.findOne({
      where: { customerId: c.customer.id },
    });
    const log = await AuditLog.findOne({
      where: { resourceId: c.signer.signatureRequestId, action: 'decline' },
    });
    expect(log).toMatchObject({
      organizationId: req.organizationId,
      customerAccountId: account!.id,
      metadata: expect.objectContaining({
        actor: expect.objectContaining({ type: 'external', id: account!.id }),
      }),
    });

    const again = await client.post(
      `/portal/signatures/${c.signer.id}/decline`,
      {
        reason: 'De novo',
      },
    );
    expect(again.status).toBe(404); // declined: no longer visible
  });

  it('canSignNow is false once the request expiry has passed', async () => {
    const { client } = await scenario({
      expiresAt: new Date(Date.now() - 1000),
    });
    const res = await client.get('/portal/signatures');
    expect(res.body.items[0].canSignNow).toBe(false);
  });

  describe.each([
    [
      'a cancelled request',
      { status: SignatureRequestStatus.CANCELLED, cancelledAt: new Date() },
    ],
    ['an expired-status request', { status: SignatureRequestStatus.EXPIRED }],
    ['a cancelledAt request still marked pending', { cancelledAt: new Date() }],
  ])('%s is invisible', (_name, requestData) => {
    it('404 on list, view, file and decline; nothing changes, no audit, no URL', async () => {
      const { req, c, client } = await scenario(requestData as any);
      const base = `/portal/signatures/${c.signer.id}`;

      expect((await client.get('/portal/signatures')).body.items).toEqual([]);
      for (const res of [
        await client.get(base),
        await client.get(`${base}/file`),
        await client.post(`${base}/decline`, { reason: 'x' }),
      ]) {
        expect(res.status).toBe(404);
        expect(res.body.code).toBe(
          'errors.portal.signatures.signatureNotFound',
        );
      }
      expect((await SignatureRequestSigner.findByPk(c.signer.id))!.status).toBe(
        SignerStatus.PENDING,
      );
      expect(await AuditLog.count({ where: { resourceId: req.id } })).toBe(0);
      expect(signedUrl).not.toHaveBeenCalled();
    });
  });

  it('a trashed document hides the signature: 404 on list, view, file and decline', async () => {
    const { req, c, client } = await scenario();
    await Document.update(
      { deletedAt: new Date() },
      { where: { id: req.documentId } },
    );
    const base = `/portal/signatures/${c.signer.id}`;

    expect((await client.get('/portal/signatures')).body.items).toEqual([]);
    for (const res of [
      await client.get(base),
      await client.get(`${base}/file`),
      await client.post(`${base}/decline`, { reason: 'x' }),
    ]) {
      expect(res.status).toBe(404);
    }
    expect((await SignatureRequestSigner.findByPk(c.signer.id))!.status).toBe(
      SignerStatus.PENDING,
    );
    expect(signedUrl).not.toHaveBeenCalled();
  });

  it('decline of an already signed signature is refused and changes nothing', async () => {
    const { c, client } = await scenario();
    await c.signer.update({
      status: SignerStatus.SIGNED,
      signedAt: new Date(),
    });

    const res = await client.post(`/portal/signatures/${c.signer.id}/decline`, {
      reason: 'Tarde demais',
    });

    expect(res.status).toBe(400);
    expect((await SignatureRequestSigner.findByPk(c.signer.id))!.status).toBe(
      SignerStatus.SIGNED,
    );
  });

  it.each([
    [{}],
    [{ reason: '' }],
    [{ reason: 'x'.repeat(501) }],
    [{ reason: 'ok', extra: 1 }],
  ])('decline validates the body %j', async (body) => {
    const { c, client } = await scenario();
    const res = await client.post(
      `/portal/signatures/${c.signer.id}/decline`,
      body,
    );
    expect(res.status).toBe(400);
  });
});
