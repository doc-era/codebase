import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { CheckDocumentAccessUseCase } from '../check-document-access.useCase';
import { CheckFolderAccessUseCase } from '../folders/check-folder-access.useCase';
import { RecalculateDocumentDepartmentsPublisher } from '../../events/recalculate-document-departments.publisher';
import { MoveDocumentUseCase } from './move-document.useCase';
import { Sequelize } from 'sequelize-typescript';
import Document from '../../../../../../database/models/document.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createDocumentFolder } from '../../../../../../../tests/factories/documentFolder.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';

describe('MoveDocumentUseCase', () => {
  let module: TestingModule;
  let moveDocumentUseCase: MoveDocumentUseCase;
  let sequelize: Sequelize;
  let documentModel: typeof Document;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        MoveDocumentUseCase,
        CheckDocumentAccessUseCase,
        CheckFolderAccessUseCase,
        RecalculateDocumentDepartmentsPublisher,
      ],
    }).compile();

    moveDocumentUseCase = module.get<MoveDocumentUseCase>(MoveDocumentUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    documentModel = sequelize.models.Document as typeof Document;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should move document to different folder', async () => {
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

      const sourceFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Source Folder',
          createdByUserId: user.id,
        },
      });

      const targetFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Target Folder',
          createdByUserId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          folderId: sourceFolder.id,
          createdByUserId: user.id,
        },
      });

      const params = {
        documentId: document.id,
        targetFolderId: targetFolder.id,
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await moveDocumentUseCase.execute(params);

      expect(result).toMatchObject({
        id: document.id,
        folderId: targetFolder.id,
        name: 'Test Document',
      });

      // Verify document was moved in database
      const updatedDocument = await documentModel.findByPk(document.id);
      expect(updatedDocument?.folderId).toBe(targetFolder.id);
    });

    it('should move document to root (null folder)', async () => {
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

      const sourceFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Source Folder',
          createdByUserId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          folderId: sourceFolder.id,
          createdByUserId: user.id,
        },
      });

      const params = {
        documentId: document.id,
        targetFolderId: null,
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await moveDocumentUseCase.execute(params);

      expect(result).toMatchObject({
        id: document.id,
        folderId: null,
        name: 'Test Document',
      });

      // Verify document was moved to root
      const updatedDocument = await documentModel.findByPk(document.id);
      expect(updatedDocument?.folderId).toBeNull();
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

      const sourceFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Source Folder',
          createdByUserId: user.id,
        },
      });

      const targetFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Target Folder',
          createdByUserId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          folderId: sourceFolder.id,
          createdByUserId: user.id,
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          documentId: document.id,
          targetFolderId: targetFolder.id,
          organizationId: organization.id,
          userId: user.id,
        };

        const result = await moveDocumentUseCase.execute(params, transaction);

        expect(result).toBeDefined();
        expect(result.folderId).toBe(targetFolder.id);

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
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

      const targetFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Target Folder',
          createdByUserId: user.id,
        },
      });

      const params = {
        documentId: randomUUID(),
        targetFolderId: targetFolder.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await expect(moveDocumentUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.notFound',
      });
    });

    it('should throw error when target folder not found', async () => {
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
        targetFolderId: randomUUID(),
        organizationId: organization.id,
        userId: user.id,
      };

      await expect(moveDocumentUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.targetFolderNotFound',
      });
    });

    it('should throw error when target folder in different organization', async () => {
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

      await createOrganizationMember({
        data: {
          organizationId: organization2.id,
          userId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization1.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const targetFolder = await createDocumentFolder({
        data: {
          organizationId: organization2.id,
          name: 'Target Folder',
          createdByUserId: user.id,
        },
      });

      const params = {
        documentId: document.id,
        targetFolderId: targetFolder.id,
        organizationId: organization1.id,
        userId: user.id,
      };

      await expect(moveDocumentUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.targetFolderNotFound',
      });
    });

    it('should allow moving to same folder (no-op)', async () => {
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

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Test Folder',
          createdByUserId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          folderId: folder.id,
          createdByUserId: user.id,
        },
      });

      const params = {
        documentId: document.id,
        targetFolderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await moveDocumentUseCase.execute(params);

      expect(result).toMatchObject({
        id: document.id,
        folderId: folder.id,
        name: 'Test Document',
      });
    });

    it('should throw error when moving to deleted folder', async () => {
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

      const targetFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Target Folder',
          createdByUserId: user.id,
        },
      });

      // Delete the folder
      await targetFolder.destroy();

      const params = {
        documentId: document.id,
        targetFolderId: targetFolder.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await expect(moveDocumentUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.targetFolderNotFound',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle document already in root (no-op)', async () => {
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
          folderId: null,
          createdByUserId: user.id,
        },
      });

      const params = {
        documentId: document.id,
        targetFolderId: null,
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await moveDocumentUseCase.execute(params);

      expect(result).toMatchObject({
        id: document.id,
        folderId: null,
        name: 'Test Document',
      });
    });

    it('should handle moving to nested folder', async () => {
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

      const parentFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Parent Folder',
          createdByUserId: user.id,
        },
      });

      const childFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Child Folder',
          parentFolderId: parentFolder.id,
          createdByUserId: user.id,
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
        targetFolderId: childFolder.id,
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await moveDocumentUseCase.execute(params);

      expect(result.folderId).toBe(childFolder.id);

      const updatedDocument = await documentModel.findByPk(document.id);
      expect(updatedDocument?.folderId).toBe(childFolder.id);
    });

    it('should handle moving from nested folder to root', async () => {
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

      const parentFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Parent Folder',
          createdByUserId: user.id,
        },
      });

      const childFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Child Folder',
          parentFolderId: parentFolder.id,
          createdByUserId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          folderId: childFolder.id,
          createdByUserId: user.id,
        },
      });

      const params = {
        documentId: document.id,
        targetFolderId: null,
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await moveDocumentUseCase.execute(params);

      expect(result.folderId).toBeNull();

      const updatedDocument = await documentModel.findByPk(document.id);
      expect(updatedDocument?.folderId).toBeNull();
    });
  });
});
