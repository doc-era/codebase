import { INestApplication, ValidationPipe } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../tests/mocks/email.mockModule';
import {
  addDocumentVersion,
  linkNewDocument,
  setupPortalOrg,
} from '../../../../tests/helpers/portal';
import { createCustomerAccount } from '../../../../tests/factories/customerAccount.factory';
import { createCustomer } from '../../../../tests/factories/customer.factory';
import { createDocument } from '../../../../tests/factories/document.factory';
import CustomerDocument from '../../../database/models/customer-document.model';
import Customer from '../../../database/models/customer.model';
import { createDocumentFolder } from '../../../../tests/factories/documentFolder.factory';
import DocumentFolder from '../../../database/models/document-folder.model';
import Document from '../../../database/models/document.model';
import DocumentVersion from '../../../database/models/document-version.model';
import { createStorageFile } from '../../../../tests/factories/storageFile.factory';
import { createSignatureRequest } from '../../../../tests/factories/signature-request.factory';
import SignedDocumentVersion from '../../../database/models/signed-document-version.model';
import { EmailModule } from '../../email/email.module';
import { GetSignedUrlUseCase } from '../../storage/useCases/getSignedUrl.useCase';
import { AllExceptionsFilter } from '../../../shared/filters/all-exceptions.filter';
import { I18nService } from '../../../shared/i18n/i18n.service';
import { PortalModule } from '../portal.module';

jest.setTimeout(60_000);

describe('PortalDocumentsController (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;
  const signed = jest.fn(async ({ storageFileId, disposition }) => ({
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
      .useValue({ execute: signed })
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

  beforeEach(() => signed.mockClear());

  afterAll(async () => {
    await app.close();
    await module.close();
  });

  async function portalClient() {
    const s = await setupPortalOrg();
    await createCustomerAccount({
      organizationId: s.organization.id,
      customerId: s.customer.id,
    });
    const login = await request(app.getHttpServer())
      .post('/portal/auth/login')
      .set('X-Portal-Slug', s.organization.slug)
      .send({ document: '52998224725', password: 'Senha@12345' });
    expect(login.status).toBe(200);
    const raw = login.headers['set-cookie'] as unknown as string[];
    const at = raw.find((c) => c.startsWith('de_portal_at='))!.split(';')[0];
    const get = (path: string) =>
      request(app.getHttpServer())
        .get(path)
        .set('X-Portal-Slug', s.organization.slug)
        .set('Cookie', at);
    return { s, get };
  }

  async function share(
    s: Awaited<ReturnType<typeof setupPortalOrg>>,
    versionId: string,
    documentId: string,
    sharedAt = new Date(),
  ) {
    await CustomerDocument.update(
      {
        visibleInPortal: true,
        portalVersionId: versionId,
        sharedAt,
        sharedByMemberId: s.member.id,
      },
      { where: { documentId, customerId: s.customer.id } },
    );
  }

  it('requires a portal session', async () => {
    const s = await setupPortalOrg();
    const res = await request(app.getHttpServer())
      .get('/portal/documents')
      .set('X-Portal-Slug', s.organization.slug);
    expect(res.status).toBe(401);
  });

  it('lists only shared, live documents of this customer, newest share first', async () => {
    const { s, get } = await portalClient();
    const a = await linkNewDocument(s);
    const b = await linkNewDocument(s);
    const notShared = await linkNewDocument(s);
    const trashed = await linkNewDocument(s);
    const unlinked = await linkNewDocument(s);
    await share(s, a.v1.id, a.document.id, new Date('2026-01-01'));
    await share(s, b.v1.id, b.document.id, new Date('2026-02-01'));
    await share(s, trashed.v1.id, trashed.document.id);
    await share(s, unlinked.v1.id, unlinked.document.id);
    await Document.update(
      { deletedAt: new Date() },
      { where: { id: trashed.document.id } },
    );
    await CustomerDocument.destroy({ where: { id: unlinked.link.id } });

    // another client of the same org, and another org, sharing their own
    const otherCustomer = await createCustomer({
      data: {
        organizationId: s.organization.id,
        name: 'Outro',
        document: '11222333000181',
        createdByMemberId: s.member.id,
      },
    });
    const otherDoc = await createDocument({
      data: { organizationId: s.organization.id, createdByUserId: s.user.id },
    });
    const ov = await addDocumentVersion(s, otherDoc.id, 1);
    await CustomerDocument.create({
      customerId: otherCustomer.id,
      documentId: otherDoc.id,
      linkedByMemberId: s.member.id,
      visibleInPortal: true,
      portalVersionId: ov.id,
      sharedAt: new Date(),
    } as any);

    const res = await get('/portal/documents');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.items.map((i: any) => i.id)).toEqual([
      b.document.id,
      a.document.id,
    ]);
    expect(res.body.items[0]).toEqual({
      id: b.document.id,
      name: b.document.name,
      sharedAt: '2026-02-01T00:00:00.000Z',
      mimeType: 'application/pdf',
      size: 1024,
      signed: false,
    });
    expect(res.body.items.map((i: any) => i.id)).not.toContain(
      notShared.document.id,
    );
  });

  it('hides a share whose pinned version was deleted', async () => {
    const { s, get } = await portalClient();
    const a = await linkNewDocument(s);
    await share(s, a.v1.id, a.document.id);
    await DocumentVersion.update(
      { deletedAt: new Date() },
      { where: { id: a.v1.id } },
    );
    const list = await get('/portal/documents');
    expect(list.body).toEqual({
      items: [],
      total: 0,
      folders: [],
      breadcrumb: [],
    });
    const file = await get(`/portal/documents/${a.document.id}/file`);
    expect(file.status).toBe(404);
    expect(file.body.code).toBe('errors.portal.documents.documentNotFound');
  });

  it('paginates, searches case-insensitively and treats wildcards literally', async () => {
    const { s, get } = await portalClient();
    const names = ['Contrato Social', 'contrato 2', '100% pronto', 'Outro'];
    for (const name of names) {
      const d = await linkNewDocument(s);
      await Document.update({ name }, { where: { id: d.document.id } });
      await share(s, d.v1.id, d.document.id);
    }
    const r1 = await get('/portal/documents?search=CONTRATO');
    expect(r1.body.total).toBe(2);
    const r2 = await get('/portal/documents?limit=1&page=2');
    expect(r2.body.items).toHaveLength(1);
    expect(r2.body.total).toBe(4);
    const r3 = await get('/portal/documents?search=%25');
    expect(r3.body.total).toBe(1);
    const r4 = await get("/portal/documents?search=x'%3B%20DROP%20TABLE");
    expect(r4.status).toBe(200);
    expect(r4.body.total).toBe(0);
    expect((await get('/portal/documents?limit=101')).status).toBe(400);
    expect((await get('/portal/documents?page=0')).status).toBe(400);
  });

  it('serves the signed copy when the client signed the document', async () => {
    const { s, get } = await portalClient();
    const a = await linkNewDocument(s);
    await share(s, a.v1.id, a.document.id);
    const signedFile = await createStorageFile({
      data: {
        organizationId: s.organization.id,
        size: 777,
        mimeType: 'application/pdf',
      },
    });
    const request = await createSignatureRequest({
      data: {
        organizationId: s.organization.id,
        documentId: a.document.id,
        documentVersionId: a.v1.id,
        requestedByUserId: s.user.id,
      },
    });
    const sv = await SignedDocumentVersion.create({
      signatureRequestId: request.id,
      documentId: a.document.id,
      originalVersionId: a.v1.id,
      storageFileId: signedFile.id,
      documentHash: 'h',
      visualDocumentHash: 'vh',
      hashAlgorithm: 'sha256',
      signaturesCount: 1,
    } as any);
    await CustomerDocument.update(
      { portalSignedVersionId: sv.id },
      { where: { documentId: a.document.id, customerId: s.customer.id } },
    );

    const file = await get(`/portal/documents/${a.document.id}/file`);
    expect(file.status).toBe(200);
    expect(signed).toHaveBeenCalledWith({
      storageFileId: signedFile.id,
      disposition: 'inline',
    });
    const detail = await get(`/portal/documents/${a.document.id}`);
    expect(detail.body).toMatchObject({ signed: true, size: 777 });
    const list = await get('/portal/documents');
    expect(list.body.items[0]).toMatchObject({ signed: true, size: 777 });
  });

  it('serves the pinned version file even when a newer version exists', async () => {
    const { s, get } = await portalClient();
    const a = await linkNewDocument(s);
    await share(s, a.v1.id, a.document.id);
    await addDocumentVersion(s, a.document.id, 2);

    const res = await get(`/portal/documents/${a.document.id}/file`);
    expect(res.status).toBe(200);
    expect(res.body.expiresIn).toBe(900);
    expect(signed).toHaveBeenCalledWith({
      storageFileId: a.v1.storageFileId,
      disposition: 'inline',
    });

    const dl = await get(
      `/portal/documents/${a.document.id}/file?disposition=attachment`,
    );
    expect(dl.status).toBe(200);
    expect(signed).toHaveBeenLastCalledWith({
      storageFileId: a.v1.storageFileId,
      disposition: 'attachment',
    });
    expect(
      (await get(`/portal/documents/${a.document.id}/file?disposition=x`))
        .status,
    ).toBe(400);
  });

  it('404s on the file of: not shared, another client, trashed, unlinked, unknown', async () => {
    const { s, get } = await portalClient();
    const notShared = await linkNewDocument(s);
    const trashed = await linkNewDocument(s);
    const unlinked = await linkNewDocument(s);
    await share(s, trashed.v1.id, trashed.document.id);
    await share(s, unlinked.v1.id, unlinked.document.id);
    await Document.update(
      { deletedAt: new Date() },
      { where: { id: trashed.document.id } },
    );
    await CustomerDocument.destroy({ where: { id: unlinked.link.id } });

    // shared with another client of another org
    const s2 = await setupPortalOrg();
    const foreign = await linkNewDocument(s2);
    await share(s2, foreign.v1.id, foreign.document.id);

    // shared and pinned, but to ANOTHER customer of the SAME org
    const otherCustomer = await createCustomer({
      data: {
        organizationId: s.organization.id,
        name: 'Outro cliente',
        document: '11222333000181',
        createdByMemberId: s.member.id,
      },
    });
    const sameOrgOther = await createDocument({
      data: { organizationId: s.organization.id, createdByUserId: s.user.id },
    });
    const sov = await addDocumentVersion(s, sameOrgOther.id, 1);
    await CustomerDocument.create({
      customerId: otherCustomer.id,
      documentId: sameOrgOther.id,
      linkedByMemberId: s.member.id,
      visibleInPortal: true,
      portalVersionId: sov.id,
      sharedAt: new Date(),
    } as any);

    // unshared (visible=false) but still holding a pinned version
    const hidden = await linkNewDocument(s);
    await share(s, hidden.v1.id, hidden.document.id);
    await CustomerDocument.update(
      { visibleInPortal: false },
      { where: { id: hidden.link.id } },
    );
    const list = await get('/portal/documents');
    expect(list.body.items.map((i: any) => i.id)).not.toContain(
      hidden.document.id,
    );
    expect(list.body.items.map((i: any) => i.id)).not.toContain(
      sameOrgOther.id,
    );

    for (const id of [
      sameOrgOther.id,
      hidden.document.id,
      notShared.document.id,
      trashed.document.id,
      unlinked.document.id,
      foreign.document.id,
      '3f2b1c0e-0000-4000-8000-000000000000',
    ]) {
      const res = await get(`/portal/documents/${id}/file`);
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('errors.portal.documents.documentNotFound');
    }
    expect(signed).not.toHaveBeenCalled();
    expect((await get('/portal/documents/not-a-uuid/file')).status).toBe(400);
  });

  it('returns the metadata of one shared document and 404s on anything not visible', async () => {
    const { s, get } = await portalClient();
    const own = await linkNewDocument(s);
    const notShared = await linkNewDocument(s);
    await share(s, own.v1.id, own.document.id, new Date('2026-03-01'));

    const ok = await get(`/portal/documents/${own.document.id}`);
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({
      id: own.document.id,
      name: own.document.name,
      sharedAt: '2026-03-01T00:00:00.000Z',
      mimeType: 'application/pdf',
      size: 1024,
      signed: false,
      breadcrumb: [],
    });

    // another org
    const s2 = await setupPortalOrg();
    const foreign = await linkNewDocument(s2);
    await share(s2, foreign.v1.id, foreign.document.id);

    // another customer of the same org
    const otherCustomer = await createCustomer({
      data: {
        organizationId: s.organization.id,
        name: 'Outro cliente',
        document: '11222333000181',
        createdByMemberId: s.member.id,
      },
    });
    const sameOrgOther = await createDocument({
      data: { organizationId: s.organization.id, createdByUserId: s.user.id },
    });
    const sov = await addDocumentVersion(s, sameOrgOther.id, 1);
    await CustomerDocument.create({
      customerId: otherCustomer.id,
      documentId: sameOrgOther.id,
      linkedByMemberId: s.member.id,
      visibleInPortal: true,
      portalVersionId: sov.id,
      sharedAt: new Date(),
    } as any);

    for (const id of [
      notShared.document.id,
      foreign.document.id,
      sameOrgOther.id,
    ]) {
      const res = await get(`/portal/documents/${id}`);
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('errors.portal.documents.documentNotFound');
    }
    expect((await get('/portal/documents/not-a-uuid')).status).toBe(400);
  });

  describe('folders', () => {
    async function folderSetup() {
      const { s, get } = await portalClient();
      const mk = (name: string, parentFolderId: string | null) =>
        createDocumentFolder({
          data: {
            organizationId: s.organization.id,
            createdByUserId: s.user.id,
            name,
            parentFolderId,
          },
        });
      const root = await mk('Cliente', null);
      await Customer.update(
        { folderId: root.id },
        { where: { id: s.customer.id } },
      );
      const fiscal = await mk('Fiscal', root.id);
      const y2026 = await mk('2026', fiscal.id);
      const interno = await mk('Interno', root.id);
      const shareIn = async (folderId: string | null) => {
        const d = await linkNewDocument(s);
        await Document.update({ folderId }, { where: { id: d.document.id } });
        await share(s, d.v1.id, d.document.id);
        return d.document.id;
      };
      return { s, get, mk, root, fiscal, y2026, interno, shareIn };
    }

    it('lists root documents and first-level folders, then drills down with a breadcrumb', async () => {
      const f = await folderSetup();
      const atRoot = await f.shareIn(f.root.id);
      const inFiscal = await f.shareIn(f.fiscal.id);
      const in2026 = await f.shareIn(f.y2026.id);
      const hidden = await f.mk('Vazia', f.root.id);
      expect(hidden).toBeTruthy();

      const rootRes = await f.get('/portal/documents');
      expect(rootRes.status).toBe(200);
      expect(rootRes.body.items.map((i: any) => i.id)).toEqual([atRoot]);
      expect(rootRes.body.total).toBe(1);
      expect(rootRes.body.folders).toEqual([
        { id: f.fiscal.id, name: 'Fiscal', documentCount: 2 },
      ]);
      expect(rootRes.body.breadcrumb).toEqual([]);

      const fiscalRes = await f.get(
        `/portal/documents?folderId=${f.fiscal.id}`,
      );
      expect(fiscalRes.body.items.map((i: any) => i.id)).toEqual([inFiscal]);
      expect(fiscalRes.body.total).toBe(1);
      expect(fiscalRes.body.folders).toEqual([
        { id: f.y2026.id, name: '2026', documentCount: 1 },
      ]);
      expect(fiscalRes.body.breadcrumb).toEqual([
        { id: f.fiscal.id, name: 'Fiscal' },
      ]);

      const yRes = await f.get(`/portal/documents?folderId=${f.y2026.id}`);
      expect(yRes.body.items.map((i: any) => i.id)).toEqual([in2026]);
      expect(yRes.body.folders).toEqual([]);
      expect(yRes.body.breadcrumb.map((b: any) => b.name)).toEqual([
        'Fiscal',
        '2026',
      ]);
    });

    it('sorts folders by name in pt-BR collation', async () => {
      const f = await folderSetup();
      const names = ['Zeta', 'Água', 'Beta'];
      for (const n of names) {
        const folder = await f.mk(n, f.root.id);
        await f.shareIn(folder.id);
      }
      const res = await f.get('/portal/documents');
      expect(res.body.folders.map((x: any) => x.name)).toEqual([
        'Água',
        'Beta',
        'Zeta',
      ]);
    });

    it('404s for folders the client cannot see', async () => {
      const f = await folderSetup();
      await f.shareIn(f.fiscal.id);
      const sibling = await f.mk('Cliente B', null);
      const secret = await f.mk('Segredo', sibling.id);
      const d = await linkNewDocument(f.s);
      await Document.update(
        { folderId: secret.id },
        { where: { id: d.document.id } },
      );
      await share(f.s, d.v1.id, d.document.id);

      for (const id of [
        f.interno.id,
        sibling.id,
        secret.id,
        f.root.id,
        '00000000-0000-4000-8000-000000000000',
      ]) {
        const res = await f.get(`/portal/documents?folderId=${id}`);
        expect(res.status).toBe(404);
        expect(res.body.code).toBe('errors.portal.documents.folderNotFound');
      }
      expect((await f.get('/portal/documents?folderId=nope')).status).toBe(400);
      // the doc linked from the sibling client's folder shows at the root
      const root = await f.get('/portal/documents');
      expect(root.body.items.map((i: any) => i.id)).toContain(d.document.id);
    });

    it('404s for a trashed subfolder', async () => {
      const f = await folderSetup();
      await f.shareIn(f.fiscal.id);
      await DocumentFolder.update(
        { deletedAt: new Date() },
        { where: { id: f.fiscal.id } },
      );
      const res = await f.get(`/portal/documents?folderId=${f.fiscal.id}`);
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('errors.portal.documents.folderNotFound');
    });

    it('search ignores folders and flattens all shared documents', async () => {
      const f = await folderSetup();
      const id = await f.shareIn(f.y2026.id);
      await Document.update({ name: 'Balanço' }, { where: { id } });
      const res = await f.get(
        `/portal/documents?search=Balan&folderId=${f.interno.id}`,
      );
      expect(res.status).toBe(200);
      expect(res.body.items.map((i: any) => i.id)).toEqual([id]);
      expect(res.body.folders).toEqual([]);
      expect(res.body.breadcrumb).toEqual([]);
    });

    it('paginates within a folder with a consistent total', async () => {
      const f = await folderSetup();
      for (let i = 0; i < 3; i++) await f.shareIn(f.fiscal.id);
      await f.shareIn(f.root.id);
      const res = await f.get(
        `/portal/documents?folderId=${f.fiscal.id}&limit=2&page=2`,
      );
      expect(res.body.total).toBe(3);
      expect(res.body.items).toHaveLength(1);
    });

    it('detail returns the visible folder path', async () => {
      const f = await folderSetup();
      const inY = await f.shareIn(f.y2026.id);
      const atRoot = await f.shareIn(null);
      const res = await f.get(`/portal/documents/${inY}`);
      expect(res.body.breadcrumb.map((b: any) => b.name)).toEqual([
        'Fiscal',
        '2026',
      ]);
      const r2 = await f.get(`/portal/documents/${atRoot}`);
      expect(r2.body.breadcrumb).toEqual([]);
    });
  });
});
