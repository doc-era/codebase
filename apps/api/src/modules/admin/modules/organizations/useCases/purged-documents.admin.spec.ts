import { ConflictException, NotFoundException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { AuthGuard } from '@nestjs/passport';
import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { createSignatureRequest } from '../../../../../../tests/factories/signature-request.factory';
import {
  createDocumentWithFiles,
  createOrgWithUser,
  createS3Spy,
  rows,
} from '../../../../../../tests/helpers/documents';
import Document from '../../../../../database/models/document.model';
import DocumentVersion from '../../../../../database/models/document-version.model';
import AuditLog from '../../../../../database/models/audit-log.model';
import SignatureRequest, {
  SignatureRequestStatus,
} from '../../../../../database/models/signature-request.model';
import { AuditAction } from '../../../../../database/enums/audit-action.enum';
import { AuditService } from '../../../../audit/audit.service';
import { SecurityAlertService } from '../../../../audit/services/security-alert.service';
import { DeleteFileUseCase } from '../../../../storage/useCases/deleteFile.useCase';
import { PermanentDeleteUseCase } from '../../../../organizations/modules/documents/useCases/trash/permanent-delete.useCase';
import { RestoreItemUseCase } from '../../../../organizations/modules/documents/useCases/trash/restore-item.useCase';
import {
  AdminPermissionsGuard,
  REQUIRED_PERMISSIONS_KEY,
} from '../../permissions/guards/admin-permissions.guard';
import { ListPurgedDocumentsController } from '../controllers/list-purged-documents.controller';
import { RestorePurgedItemController } from '../controllers/restore-purged-item.controller';
import { ListPurgedDocumentsUseCase } from './list-purged-documents.useCase';
import { RestorePurgedItemUseCase } from './restore-purged-item.useCase';

describe('Back office: purged documents', () => {
  let module: TestingModule;
  let purge: PermanentDeleteUseCase;
  let list: ListPurgedDocumentsUseCase;
  let restore: RestorePurgedItemUseCase;
  const { s3 } = createS3Spy();
  const admin = { id: randomUUID(), email: 'suporte@docera.test' };

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        PermanentDeleteUseCase,
        DeleteFileUseCase,
        AuditService,
        SecurityAlertService,
        RestoreItemUseCase,
        ListPurgedDocumentsUseCase,
        RestorePurgedItemUseCase,
      ],
    })
      .overrideProvider('S3_CLIENT')
      .useValue(s3)
      .compile();
    purge = module.get(PermanentDeleteUseCase);
    list = module.get(ListPurgedDocumentsUseCase);
    restore = module.get(RestorePurgedItemUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  beforeEach(() => {
    s3.send.mockReset();
    s3.send.mockResolvedValue({});
  });

  /** A trashed document (2 versions) sent for signature, then purged. */
  const createPurgedDocument = async (
    organizationId: string,
    userId: string,
  ) => {
    const doc = await createDocumentWithFiles(organizationId, userId, {
      deletedAt: new Date(Date.now() - 40 * 86_400_000),
      versions: 2,
    });
    const request = await createSignatureRequest({
      data: {
        organizationId,
        documentId: doc.document.id,
        documentVersionId: doc.versions[1].id,
        requestedByUserId: userId,
      },
    });
    await purge.execute({
      organizationId,
      itemType: 'document',
      itemId: doc.document.id,
      userId,
    });
    return { ...doc, request };
  };

  describe('routes', () => {
    it.each([
      [
        'GET purged-documents',
        ListPurgedDocumentsController,
        'list',
        'organizations.view',
      ],
      [
        'POST purged-documents/:documentId/restore',
        RestorePurgedItemController,
        'restoreDocument',
        'organizations.restore_documents',
      ],
      [
        'POST purged-versions/:versionId/restore',
        RestorePurgedItemController,
        'restoreVersion',
        'organizations.restore_documents',
      ],
    ])(
      '%s needs an admin session and the permission',
      (_route: string, controller: any, method: string, permission: string) => {
        const handler = controller.prototype[method];
        const guards = [
          ...(Reflect.getMetadata(GUARDS_METADATA, controller) ?? []),
          ...(Reflect.getMetadata(GUARDS_METADATA, handler) ?? []),
        ];
        // AuthGuard() is memoized: same class for the same strategy
        expect(guards).toEqual([AuthGuard('admin-jwt'), AdminPermissionsGuard]);
        const permissions =
          Reflect.getMetadata(REQUIRED_PERMISSIONS_KEY, handler) ??
          Reflect.getMetadata(REQUIRED_PERMISSIONS_KEY, controller);
        expect(permissions).toEqual([permission]);
      },
    );
  });

  describe('list', () => {
    it("lists the organization's purged documents and old versions, with their signature requests", async () => {
      const a = await createOrgWithUser();
      const b = await createOrgWithUser();
      const purged = await createPurgedDocument(a.organization.id, a.user.id);
      const otherOrg = await createPurgedDocument(b.organization.id, b.user.id);
      const withOld = await createDocumentWithFiles(
        a.organization.id,
        a.user.id,
        { versions: 2 },
      );
      await createSignatureRequest({
        data: {
          organizationId: a.organization.id,
          documentId: withOld.document.id,
          documentVersionId: withOld.versions[0].id,
          requestedByUserId: a.user.id,
          status: SignatureRequestStatus.COMPLETED,
        },
      });
      await DocumentVersion.unscoped().update(
        { deletedAt: new Date() },
        { where: { id: withOld.versions[0].id } },
      );
      await purge.execute({
        organizationId: a.organization.id,
        itemType: 'version',
        itemId: withOld.versions[0].id,
      });
      // Trashed but not purged: not listed
      await createDocumentWithFiles(a.organization.id, a.user.id, {
        deletedAt: new Date(),
      });

      const result = await list.execute({ organizationId: a.organization.id });

      expect(result.pagination.total).toBe(1);
      expect(result.documents).toHaveLength(1);
      expect(result.documents[0]).toMatchObject({
        id: purged.document.id,
        name: purged.document.name,
        purgedByUserId: a.user.id,
        versions: purged.versions.map((v) => ({
          id: v.id,
          versionNumber: v.versionNumber,
        })),
        signatureRequests: [
          {
            id: purged.request.id,
            documentVersionId: purged.versions[1].id,
            status: SignatureRequestStatus.CANCELLED,
          },
        ],
      });
      expect(result.versions).toHaveLength(1);
      expect(result.versions[0]).toMatchObject({
        id: withOld.versions[0].id,
        documentId: withOld.document.id,
        purgedByUserId: null,
        signatureRequests: [{ status: SignatureRequestStatus.COMPLETED }],
      });
      expect(JSON.stringify(result)).not.toContain(otherOrg.document.id);
    });

    it('404s for an unknown organization', async () => {
      await expect(
        list.execute({ organizationId: randomUUID() }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('restore', () => {
    it('puts a purged document back in the trash (not live), restarting the retention, and records it', async () => {
      const { organization, user } = await createOrgWithUser();
      const purged = await createPurgedDocument(organization.id, user.id);
      const before = Date.now();

      const result = await restore.execute({
        organizationId: organization.id,
        itemType: 'document',
        itemId: purged.document.id,
        admin,
      });

      expect(result).toMatchObject({
        itemType: 'document',
        id: purged.document.id,
      });
      const doc = await rows.document(purged.document.id);
      expect(doc!.purgedAt).toBeNull();
      expect(doc!.deletedAt!.getTime()).toBeGreaterThanOrEqual(before);
      // In the trash again, with its versions
      expect(
        await Document.scope('onlyDeleted').findByPk(purged.document.id),
      ).not.toBeNull();
      expect(await Document.findByPk(purged.document.id)).toBeNull();
      for (const v of purged.versions) {
        const version = await rows.version(v.id);
        expect(version!.purgedAt).toBeNull();
        expect(version!.deletedAt).not.toBeNull();
      }

      const [entry] = await AuditLog.findAll({
        where: {
          resourceId: purged.document.id,
          action: AuditAction.RESTORE,
        },
      });
      expect(entry).toMatchObject({
        organizationId: organization.id,
        userId: null,
        resourceType: 'document',
      });
      expect((entry.metadata as any).actor).toMatchObject({
        type: 'admin',
        id: admin.id,
        email: admin.email,
      });

      // The organization can now bring it back from its trash; the request
      // cancelled by the purge stays cancelled.
      await module.get(RestoreItemUseCase).execute({
        organizationId: organization.id,
        itemType: 'document',
        itemId: purged.document.id,
      });
      expect(await Document.findByPk(purged.document.id)).not.toBeNull();
      const request = await SignatureRequest.findByPk(purged.request.id);
      expect(request!.status).toBe(SignatureRequestStatus.CANCELLED);
    });

    it('keeps an old version that was purged on its own purged', async () => {
      const { organization, user } = await createOrgWithUser();
      const doc = await createDocumentWithFiles(organization.id, user.id, {
        versions: 2,
      });
      for (const v of doc.versions) {
        await createSignatureRequest({
          data: {
            organizationId: organization.id,
            documentId: doc.document.id,
            documentVersionId: v.id,
            requestedByUserId: user.id,
          },
        });
      }
      await DocumentVersion.unscoped().update(
        { deletedAt: new Date() },
        { where: { id: doc.versions[0].id } },
      );
      await purge.execute({
        organizationId: organization.id,
        itemType: 'version',
        itemId: doc.versions[0].id,
      });
      await new Promise((resolve) => setTimeout(resolve, 5));
      await rows
        .document(doc.document.id)
        .then((d) => d!.update({ deletedAt: new Date() }));
      await DocumentVersion.unscoped().update(
        { deletedAt: new Date() },
        { where: { id: doc.versions[1].id } },
      );
      await purge.execute({
        organizationId: organization.id,
        itemType: 'document',
        itemId: doc.document.id,
      });

      await restore.execute({
        organizationId: organization.id,
        itemType: 'document',
        itemId: doc.document.id,
        admin,
      });

      expect((await rows.version(doc.versions[0].id))!.purgedAt).not.toBeNull();
      expect((await rows.version(doc.versions[1].id))!.purgedAt).toBeNull();
    });

    it("404s for another organization's purged document and changes nothing", async () => {
      const a = await createOrgWithUser();
      const b = await createOrgWithUser();
      const purged = await createPurgedDocument(b.organization.id, b.user.id);

      await expect(
        restore.execute({
          organizationId: a.organization.id,
          itemType: 'document',
          itemId: purged.document.id,
          admin,
        }),
      ).rejects.toThrow(NotFoundException);

      expect(
        (await rows.document(purged.document.id))!.purgedAt,
      ).not.toBeNull();
      expect(
        await AuditLog.count({
          where: {
            resourceId: purged.document.id,
            action: AuditAction.RESTORE,
          },
        }),
      ).toBe(0);
    });

    it('404s for a document that is live or only in the trash', async () => {
      const { organization, user } = await createOrgWithUser();
      const live = await createDocumentWithFiles(organization.id, user.id);
      const trashed = await createDocumentWithFiles(organization.id, user.id, {
        deletedAt: new Date(),
      });
      for (const doc of [live, trashed]) {
        await expect(
          restore.execute({
            organizationId: organization.id,
            itemType: 'document',
            itemId: doc.document.id,
            admin,
          }),
        ).rejects.toThrow(NotFoundException);
      }
    });

    it('puts a purged old version back in the trash of its live document', async () => {
      const { organization, user } = await createOrgWithUser();
      const doc = await createDocumentWithFiles(organization.id, user.id, {
        versions: 2,
      });
      await createSignatureRequest({
        data: {
          organizationId: organization.id,
          documentId: doc.document.id,
          documentVersionId: doc.versions[0].id,
          requestedByUserId: user.id,
        },
      });
      await DocumentVersion.unscoped().update(
        { deletedAt: new Date() },
        { where: { id: doc.versions[0].id } },
      );
      await purge.execute({
        organizationId: organization.id,
        itemType: 'version',
        itemId: doc.versions[0].id,
      });

      await restore.execute({
        organizationId: organization.id,
        itemType: 'version',
        itemId: doc.versions[0].id,
        admin,
      });

      expect(
        await DocumentVersion.scope('onlyDeleted').findByPk(doc.versions[0].id),
      ).not.toBeNull();
    });

    it('refuses a version whose document is purged too (restore the document)', async () => {
      const { organization, user } = await createOrgWithUser();
      const purged = await createPurgedDocument(organization.id, user.id);

      await expect(
        restore.execute({
          organizationId: organization.id,
          itemType: 'version',
          itemId: purged.versions[0].id,
          admin,
        }),
      ).rejects.toThrow(ConflictException);
      expect(
        (await rows.version(purged.versions[0].id))!.purgedAt,
      ).not.toBeNull();
    });
  });
});
