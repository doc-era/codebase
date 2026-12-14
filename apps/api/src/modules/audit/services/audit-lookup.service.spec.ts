import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createUser } from '../../../../tests/factories/user.factory';
import { createDocument } from '../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../tests/factories/storageFile.factory';
import { generateUniqueEmail } from '../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';
import { AuditLookupService } from './audit-lookup.service';

describe('AuditLookupService.nameOf', () => {
  let module: TestingModule;
  let lookup: AuditLookupService;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [AuditLookupService],
    }).compile();
    lookup = module.get(AuditLookupService);
  });

  afterAll(async () => {
    await module.close();
  });

  const setup = async () => {
    const organization = await createOrganization({
      data: { name: generateUniqueOrgName() },
    });
    const user = await createUser({
      data: { email: generateUniqueEmail('user') },
    });
    const document = await createDocument({
      data: {
        organizationId: organization.id,
        name: 'Contrato social',
        createdByUserId: user.id,
      },
    });
    return { organization, user, document };
  };

  it('returns the name of a plain item', async () => {
    const { document } = await setup();

    expect(await lookup.nameOf('document', document.id)).toEqual({
      name: 'Contrato social',
    });
  });

  it('returns a version as its number and the document name, not a Portuguese sentence', async () => {
    const { organization, user, document } = await setup();
    const file = await createStorageFile({
      data: { organizationId: organization.id, uploadedBy: user.id },
    });
    const version = await createDocumentVersion({
      data: {
        documentId: document.id,
        storageFileId: file.id,
        uploadedByUserId: user.id,
        versionNumber: 3,
      },
    });

    expect(await lookup.nameOf('document_version', version.id)).toEqual({
      name: 'Contrato social',
      versionNumber: 3,
    });
    expect(await lookup.nameOf('trash', version.id, 'version')).toEqual({
      name: 'Contrato social',
      versionNumber: 3,
    });
  });

  it('is null for an unknown or malformed id', async () => {
    expect(await lookup.nameOf('document', 'not-a-uuid')).toBeNull();
    expect(
      await lookup.nameOf('document', '00000000-0000-4000-8000-000000000000'),
    ).toBeNull();
  });
});
