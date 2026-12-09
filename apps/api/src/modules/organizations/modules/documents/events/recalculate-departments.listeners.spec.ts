import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import { randomUUID } from 'node:crypto';
import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { InMemoryBus } from '../../../../../../tests/helpers/in-memory-bus';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { createDocumentFolder } from '../../../../../../tests/factories/documentFolder.factory';
import { createDocumentDepartment } from '../../../../../../tests/factories/documentDepartment.factory';
import { createDocumentFolderDepartment } from '../../../../../../tests/factories/documentFolderDepartment.factory';
import { createOrganizationDepartment } from '../../../../../../tests/factories/organizationDepartment.factory';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import Document from '../../../../../database/models/document.model';
import DocumentFolder from '../../../../../database/models/document-folder.model';
import { ResolveDepartmentIdsUseCase } from '../useCases/resolve-department-ids.useCase';
import { RecalculateDocumentDepartmentsListener } from './recalculate-document-departments.listener';
import { RecalculateDocumentDepartmentsPublisher } from './recalculate-document-departments.publisher';
import { RecalculateFolderDepartmentsListener } from './recalculate-folder-departments.listener';
import { RecalculateFolderDepartmentsPublisher } from './recalculate-folder-departments.publisher';

/**
 * resolvedDepartmentIds drives who can see a document, and it is only kept
 * up to date by these two listeners. A dropped or mis-routed message leaves
 * the access list stale without any visible error.
 */
describe('Department recalculation listeners', () => {
  let module: TestingModule;
  const bus = new InMemoryBus();

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        ResolveDepartmentIdsUseCase,
        RecalculateDocumentDepartmentsListener,
        RecalculateDocumentDepartmentsPublisher,
        RecalculateFolderDepartmentsListener,
        RecalculateFolderDepartmentsPublisher,
      ],
    })
      .overrideProvider(AmqpConnection)
      .useValue(bus.connection)
      .compile();

    bus.subscribe(module, [
      RecalculateDocumentDepartmentsListener,
      RecalculateFolderDepartmentsListener,
    ]);
  });

  afterAll(async () => {
    await module.close();
  });

  const setup = async () => {
    const organization = await createOrganization({
      data: { name: generateUniqueOrgName() },
    });
    const user = await createUser({ data: {} });
    const [finance, legal, hr] = await Promise.all(
      ['Financeiro', 'Jurídico', 'RH'].map((name) =>
        createOrganizationDepartment({
          organizationId: organization.id,
          data: { name },
        }),
      ),
    );
    return { organization, user, finance, legal, hr };
  };

  const resolvedOf = async (model: 'document' | 'folder', id: string) => {
    const row =
      model === 'document'
        ? await Document.unscoped().findByPk(id)
        : await DocumentFolder.unscoped().findByPk(id);
    return [...(row?.resolvedDepartmentIds ?? [])].sort();
  };

  it('a document gets its own departments plus its folder’s', async () => {
    const { organization, user, finance, legal } = await setup();
    const folder = await createDocumentFolder({
      data: {
        organizationId: organization.id,
        createdByUserId: user.id,
        resolvedDepartmentIds: [finance.id],
      },
    });
    const document = await createDocument({
      data: {
        organizationId: organization.id,
        createdByUserId: user.id,
        folderId: folder.id,
      },
    });
    await createDocumentDepartment({
      data: { documentId: document.id, departmentId: legal.id },
    });

    await module.get(RecalculateDocumentDepartmentsListener).execute({
      documentId: document.id,
      organizationId: organization.id,
    });

    expect(await resolvedOf('document', document.id)).toEqual(
      [finance.id, legal.id].sort(),
    );
  });

  it('a folder change cascades through every subfolder and document via the bus', async () => {
    const { organization, user, finance, legal, hr } = await setup();
    const root = await createDocumentFolder({
      data: { organizationId: organization.id, createdByUserId: user.id },
    });
    const child = await createDocumentFolder({
      data: {
        organizationId: organization.id,
        createdByUserId: user.id,
        parentFolderId: root.id,
      },
    });
    const grandchild = await createDocumentFolder({
      data: {
        organizationId: organization.id,
        createdByUserId: user.id,
        parentFolderId: child.id,
      },
    });
    const docInRoot = await createDocument({
      data: {
        organizationId: organization.id,
        createdByUserId: user.id,
        folderId: root.id,
      },
    });
    const docDeep = await createDocument({
      data: {
        organizationId: organization.id,
        createdByUserId: user.id,
        folderId: grandchild.id,
      },
    });
    await createDocumentDepartment({
      data: { documentId: docDeep.id, departmentId: hr.id },
    });
    await createDocumentFolderDepartment({
      data: { documentFolderId: child.id, departmentId: legal.id },
    });

    // Root folder is restricted to Finance (what UpdateFolder publishes)
    await createDocumentFolderDepartment({
      data: { documentFolderId: root.id, departmentId: finance.id },
    });
    await module.get(RecalculateFolderDepartmentsPublisher).execute({
      folderId: root.id,
      organizationId: organization.id,
      propagateToChildren: true,
    });
    await bus.deliverAll();

    expect(await resolvedOf('folder', root.id)).toEqual([finance.id]);
    expect(await resolvedOf('document', docInRoot.id)).toEqual([finance.id]);
    expect(await resolvedOf('folder', child.id)).toEqual(
      [finance.id, legal.id].sort(),
    );
    expect(await resolvedOf('folder', grandchild.id)).toEqual(
      [finance.id, legal.id].sort(),
    );
    expect(await resolvedOf('document', docDeep.id)).toEqual(
      [finance.id, legal.id, hr.id].sort(),
    );
  });

  it('a trashed child is not recalculated', async () => {
    const { organization, user, finance } = await setup();
    const root = await createDocumentFolder({
      data: { organizationId: organization.id, createdByUserId: user.id },
    });
    const trashed = await createDocument({
      data: {
        organizationId: organization.id,
        createdByUserId: user.id,
        folderId: root.id,
        deletedAt: new Date(),
      },
    });
    await createDocumentFolderDepartment({
      data: { documentFolderId: root.id, departmentId: finance.id },
    });
    const before = bus.published.length;

    await module.get(RecalculateFolderDepartmentsListener).execute({
      folderId: root.id,
      organizationId: organization.id,
      propagateToChildren: true,
    });

    expect(bus.published.slice(before)).toEqual([]);
    expect(await resolvedOf('document', trashed.id)).toEqual([]);
  });

  it('is idempotent: delivering the same recalculation twice gives the same result', async () => {
    const { organization, user, finance } = await setup();
    const folder = await createDocumentFolder({
      data: { organizationId: organization.id, createdByUserId: user.id },
    });
    const document = await createDocument({
      data: {
        organizationId: organization.id,
        createdByUserId: user.id,
        folderId: folder.id,
      },
    });
    await createDocumentFolderDepartment({
      data: { documentFolderId: folder.id, departmentId: finance.id },
    });

    await module.get(RecalculateFolderDepartmentsPublisher).execute({
      folderId: folder.id,
      organizationId: organization.id,
      propagateToChildren: true,
    });
    await bus.deliverAll({ times: 2 });

    expect(await resolvedOf('folder', folder.id)).toEqual([finance.id]);
    expect(await resolvedOf('document', document.id)).toEqual([finance.id]);
  });

  it('acks (does not throw into the DLQ) a recalculation for a document or folder deleted before consumption', async () => {
    const organization = await createOrganization({
      data: { name: generateUniqueOrgName() },
    });

    await expect(
      module.get(RecalculateDocumentDepartmentsListener).execute({
        documentId: randomUUID(),
        organizationId: organization.id,
      }),
    ).resolves.toBeUndefined();
    await expect(
      module.get(RecalculateFolderDepartmentsListener).execute({
        folderId: randomUUID(),
        organizationId: organization.id,
        propagateToChildren: true,
      }),
    ).resolves.toBeUndefined();
  });
});
