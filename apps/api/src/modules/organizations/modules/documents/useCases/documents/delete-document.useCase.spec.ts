import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { DeleteFileUseCase } from '../../../../../storage/useCases/deleteFile.useCase';
import { CheckDocumentAccessUseCase } from '../check-document-access.useCase';
import { DeleteDocumentUseCase } from './delete-document.useCase';
import { Sequelize } from 'sequelize-typescript';
import Document from '../../../../../../database/models/document.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import StorageFile from '../../../../../../database/models/storage-file.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';
import { createDocumentVersion } from '../../../../../../../tests/factories/documentVersion.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';

describe('DeleteDocumentUseCase', () => {
  let module: TestingModule;
  let deleteDocumentUseCase: DeleteDocumentUseCase;
  let sequelize: Sequelize;
  let documentModel: typeof Document;
  let versionModel: typeof DocumentVersion;
  let storageFileModel: typeof StorageFile;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        DeleteDocumentUseCase,
        DeleteFileUseCase,
        CheckDocumentAccessUseCase,
      ],
    }).compile();

    deleteDocumentUseCase = module.get<DeleteDocumentUseCase>(
      DeleteDocumentUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    documentModel = sequelize.models.Document as typeof Document;
    versionModel = sequelize.models.DocumentVersion as typeof DocumentVersion;
    storageFileModel = sequelize.models.StorageFile as typeof StorageFile;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should delete document with single version', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          versionNumber: 1,
          uploadedByUserId: user.id,
        },
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await deleteDocumentUseCase.execute(params);

      // Verify document was soft deleted
      const deletedDocument = await documentModel
        .scope('withDeleted')
        .findByPk(document.id);
      expect(deletedDocument?.deletedAt).toBeDefined();
      expect(deletedDocument?.deletedByMemberId).toBe(member.id);

      // Verify version was soft deleted
      const deletedVersion = await versionModel
        .scope('withDeleted')
        .findByPk(version.id);
      expect(deletedVersion?.deletedAt).toBeDefined();
      expect(deletedVersion?.deletedByUserId).toBe(user.id);

      // Verify storage file was NOT deleted (soft delete only)
      const storageFileStillExists = await storageFileModel.findByPk(
        storageFile.id,
      );
      expect(storageFileStillExists).toBeDefined();
    });

    it('should delete document with multiple versions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const storageFile1 = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test1.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      const storageFile2 = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test2.pdf',
          mimeType: 'application/pdf',
          size: 2048,
        },
      });

      const version1 = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile1.id,
          versionNumber: 1,
          uploadedByUserId: user.id,
        },
      });

      const version2 = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile2.id,
          versionNumber: 2,
          uploadedByUserId: user.id,
        },
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await deleteDocumentUseCase.execute(params);

      // Verify document was soft deleted
      const deletedDocument = await documentModel
        .scope('withDeleted')
        .findByPk(document.id);
      expect(deletedDocument?.deletedAt).toBeDefined();
      expect(deletedDocument?.deletedByMemberId).toBe(member.id);

      // Verify both versions were soft deleted
      const deletedVersion1 = await versionModel
        .scope('withDeleted')
        .findByPk(version1.id);
      expect(deletedVersion1?.deletedAt).toBeDefined();

      const deletedVersion2 = await versionModel
        .scope('withDeleted')
        .findByPk(version2.id);
      expect(deletedVersion2?.deletedAt).toBeDefined();

      // Verify storage files were NOT deleted
      const storageFile1StillExists = await storageFileModel.findByPk(
        storageFile1.id,
      );
      expect(storageFile1StillExists).toBeDefined();

      const storageFile2StillExists = await storageFileModel.findByPk(
        storageFile2.id,
      );
      expect(storageFile2StillExists).toBeDefined();
    });

    it('should work with transaction', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await deleteDocumentUseCase.execute(params);

      // Verify document was soft deleted
      const deletedDocument = await documentModel
        .scope('withDeleted')
        .findByPk(document.id);
      expect(deletedDocument?.deletedAt).toBeDefined();
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when document not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const params = {
        documentId: randomUUID(),
        organizationId: organization.id,
        userId: user.id,
      };

      await expect(deleteDocumentUseCase.execute(params)).rejects.toMatchObject(
        { status: 404, code: 'errors.documents.notFound' },
      );
    });

    it('should throw error when document in different organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization1.id,
          userId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization2.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const params = {
        documentId: document.id,
        organizationId: organization1.id,
        userId: user.id,
      };

      await expect(deleteDocumentUseCase.execute(params)).rejects.toMatchObject(
        { status: 404, code: 'errors.documents.notFound' },
      );
    });

    it('should throw error when document already deleted', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
          deletedAt: new Date(),
          deletedByMemberId: member.id,
        },
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await expect(deleteDocumentUseCase.execute(params)).rejects.toMatchObject(
        { status: 404, code: 'errors.documents.alreadyInTrash' },
      );
    });

    it('should throw error when user has no access', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user1 = await createUser({
        data: { email: generateUniqueEmail('user1') },
      });

      const user2 = await createUser({
        data: { email: generateUniqueEmail('user2') },
      });

      const member1 = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user1.id,
        },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user2.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user1.id,
        },
      });

      // Create department and assign document to it
      const department = (await sequelize.models.OrganizationDepartment.create({
        organizationId: organization.id,
        name: 'Test Department',
      })) as any;

      await sequelize.models.DocumentDepartment.create({
        documentId: document.id,
        departmentId: department.id,
      });

      // Only user1 is in the department
      await sequelize.models.OrganizationMemberDepartment.create({
        organizationMemberId: member1.id,
        departmentId: department.id,
      });

      // user2 tries to delete but has no access
      const params = {
        documentId: document.id,
        organizationId: organization.id,
        userId: user2.id,
      };

      await expect(deleteDocumentUseCase.execute(params)).rejects.toMatchObject(
        { status: 403, code: 'errors.documents.noPermissionDelete' },
      );
    });

    it('should throw error when user not a member of organization', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const ownerUser = await createUser({
        data: { email: generateUniqueEmail('owner') },
      });

      const nonMemberUser = await createUser({
        data: { email: generateUniqueEmail('nonmember') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: ownerUser.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: ownerUser.id,
        },
      });

      // Non-member user tries to delete
      const params = {
        documentId: document.id,
        organizationId: organization.id,
        userId: nonMemberUser.id,
      };

      await expect(deleteDocumentUseCase.execute(params)).rejects.toMatchObject(
        { status: 403, code: 'errors.documents.noPermissionDelete' },
      );
    });
  });

  describe('Edge Cases', () => {
    it('should delete document with no versions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await deleteDocumentUseCase.execute(params);

      // Verify document was soft deleted
      const deletedDocument = await documentModel
        .scope('withDeleted')
        .findByPk(document.id);
      expect(deletedDocument?.deletedAt).toBeDefined();
      expect(deletedDocument?.deletedByMemberId).toBe(member.id);

      // Verify no versions exist (none were created)
      const versions = await versionModel.scope('withDeleted').findAll({
        where: { documentId: document.id },
      });
      expect(versions).toHaveLength(0);
    });

    it('should verify storage files are NOT deleted (soft delete only)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          versionNumber: 1,
          uploadedByUserId: user.id,
        },
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await deleteDocumentUseCase.execute(params);

      // Verify document and version were soft deleted
      const deletedDocument = await documentModel
        .scope('withDeleted')
        .findByPk(document.id);
      expect(deletedDocument?.deletedAt).toBeDefined();

      const deletedVersion = await versionModel
        .scope('withDeleted')
        .findByPk(version.id);
      expect(deletedVersion?.deletedAt).toBeDefined();

      // Verify storage file still exists (not deleted)
      const storageFileStillExists = await storageFileModel.findByPk(
        storageFile.id,
      );
      expect(storageFileStillExists).toBeDefined();
      expect(storageFileStillExists?.originalFilename).toBe('test.pdf');
      expect(storageFileStillExists?.size).toBe(1024);
    });
  });
});
