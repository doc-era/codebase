import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import {
  linkNewDocument,
  setupPortalOrg,
} from '../../../../tests/helpers/portal';
import { createDocumentFolder } from '../../../../tests/factories/documentFolder.factory';
import { createCustomer } from '../../../../tests/factories/customer.factory';
import CustomerDocument from '../../../database/models/customer-document.model';
import Customer from '../../../database/models/customer.model';
import Document from '../../../database/models/document.model';
import DocumentFolder from '../../../database/models/document-folder.model';
import {
  buildPortalFolderIndex,
  portalBreadcrumb,
} from './portal-folder-index';

jest.setTimeout(60_000);

describe('buildPortalFolderIndex', () => {
  let module: TestingModule;

  beforeAll(async () => {
    module = await createTestModuleBuilder({ providers: [] }).compile();
  });
  afterAll(() => module.close());

  type S = Awaited<ReturnType<typeof setupPortalOrg>>;

  const folder = (s: S, name: string, parentFolderId: string | null) =>
    createDocumentFolder({
      data: {
        organizationId: s.organization.id,
        createdByUserId: s.user.id,
        name,
        parentFolderId,
      },
    });

  async function sharedDoc(s: S, folderId: string | null) {
    const d = await linkNewDocument(s);
    await Document.update({ folderId }, { where: { id: d.document.id } });
    await CustomerDocument.update(
      {
        visibleInPortal: true,
        portalVersionId: d.v1.id,
        sharedAt: new Date(),
        sharedByMemberId: s.member.id,
      },
      { where: { id: d.link.id } },
    );
    return d.document.id;
  }

  async function withClientFolder() {
    const s = await setupPortalOrg();
    const c = await folder(s, 'Cliente', null);
    await Customer.update({ folderId: c.id }, { where: { id: s.customer.id } });
    return { s, c };
  }

  it('indexes only folders holding shared documents, with counts and parents', async () => {
    const { s, c } = await withClientFolder();
    const fiscal = await folder(s, 'Fiscal', c.id);
    const y2026 = await folder(s, '2026', fiscal.id);
    const interno = await folder(s, 'Interno', c.id);
    const doc1 = await sharedDoc(s, y2026.id);
    // linked but not shared, inside Interno
    const d2 = await linkNewDocument(s);
    await Document.update(
      { folderId: interno.id },
      { where: { id: d2.document.id } },
    );

    const idx = await buildPortalFolderIndex(s.organization.id, s.customer.id);
    expect(idx.rootFolderId).toBe(c.id);
    expect([...idx.folders.keys()].sort()).toEqual(
      [fiscal.id, y2026.id].sort(),
    );
    expect(idx.folders.get(fiscal.id)).toEqual({
      id: fiscal.id,
      name: 'Fiscal',
      parentId: null,
      sharedCount: 1,
    });
    expect(idx.folders.get(y2026.id)).toMatchObject({
      parentId: fiscal.id,
      sharedCount: 1,
    });
    expect(idx.folderOfDocument.get(doc1)).toBe(y2026.id);
    expect(idx.folderOfDocument.has(d2.document.id)).toBe(false);
    expect(portalBreadcrumb(idx, y2026.id).map((b) => b.name)).toEqual([
      'Fiscal',
      '2026',
    ]);
  });

  it('maps a document directly in the client folder, or outside it, to the root', async () => {
    const { s, c } = await withClientFolder();
    const elsewhere = await folder(s, 'Outra', null);
    const inRoot = await sharedDoc(s, c.id);
    const outside = await sharedDoc(s, elsewhere.id);
    const noFolder = await sharedDoc(s, null);
    const idx = await buildPortalFolderIndex(s.organization.id, s.customer.id);
    expect(idx.folderOfDocument.get(inRoot)).toBeNull();
    expect(idx.folderOfDocument.get(outside)).toBeNull();
    expect(idx.folderOfDocument.get(noFolder)).toBeNull();
    expect(idx.folders.size).toBe(0);
  });

  it('excludes trashed subfolders (their documents fall back to the root)', async () => {
    const { s, c } = await withClientFolder();
    const gone = await folder(s, 'Lixeira', c.id);
    const doc = await sharedDoc(s, gone.id);
    await DocumentFolder.update(
      { deletedAt: new Date() },
      { where: { id: gone.id } },
    );
    const idx = await buildPortalFolderIndex(s.organization.id, s.customer.id);
    expect(idx.folders.size).toBe(0);
    expect(idx.folderOfDocument.get(doc)).toBeNull();
  });

  it("never exposes another client's folder, even for a doc shared by link", async () => {
    const { s, c } = await withClientFolder();
    const other = await createCustomer({
      data: {
        organizationId: s.organization.id,
        name: 'Outro',
        document: '11222333000181',
        createdByMemberId: s.member.id,
      },
    });
    const otherRoot = await folder(s, 'Cliente B', null);
    await Customer.update(
      { folderId: otherRoot.id },
      { where: { id: other.id } },
    );
    const secret = await folder(s, 'Segredo', otherRoot.id);
    const doc = await sharedDoc(s, secret.id);
    const idx = await buildPortalFolderIndex(s.organization.id, s.customer.id);
    expect(idx.rootFolderId).toBe(c.id);
    expect(idx.folders.has(secret.id)).toBe(false);
    expect(idx.folderOfDocument.get(doc)).toBeNull();
  });

  it('has no root when the client has no folder, or its folder is trashed', async () => {
    const s = await setupPortalOrg();
    const doc = await sharedDoc(s, null);
    let idx = await buildPortalFolderIndex(s.organization.id, s.customer.id);
    expect(idx.rootFolderId).toBeNull();
    expect(idx.folderOfDocument.get(doc)).toBeNull();

    const c = await folder(s, 'Cliente', null);
    await Customer.update({ folderId: c.id }, { where: { id: s.customer.id } });
    await DocumentFolder.update(
      { deletedAt: new Date() },
      { where: { id: c.id } },
    );
    idx = await buildPortalFolderIndex(s.organization.id, s.customer.id);
    expect(idx.rootFolderId).toBeNull();
  });

  it('survives a parent_folder_id cycle without hanging', async () => {
    const { s, c } = await withClientFolder();
    const b = await folder(s, 'B', c.id);
    const d = await folder(s, 'C', b.id);
    const doc = await sharedDoc(s, d.id);
    // corrupt data: the client folder's parent is its own grandchild
    await DocumentFolder.update(
      { parentFolderId: d.id },
      { where: { id: c.id } },
    );
    const idx = await buildPortalFolderIndex(s.organization.id, s.customer.id);
    expect(idx.rootFolderId).toBe(c.id);
    expect(idx.folderOfDocument.get(doc)).toBe(d.id);
    expect(portalBreadcrumb(idx, d.id).map((x) => x.name)).toEqual(['B', 'C']);
    // a cyclic index handed to the breadcrumb walk is bounded too
    idx.folders.get(b.id)!.parentId = d.id;
    expect(portalBreadcrumb(idx, d.id).length).toBeLessThanOrEqual(2);
  });
});
