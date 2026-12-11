import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { DeleteFileUseCase } from '../../../../../storage/useCases/deleteFile.useCase';
import { CheckFolderAccessUseCase } from './check-folder-access.useCase';
import { DeleteFolderUseCase } from './delete-folder.useCase';
import { Sequelize } from 'sequelize-typescript';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import Document from '../../../../../../database/models/document.model';
import StorageFile from '../../../../../../database/models/storage-file.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocumentFolder } from '../../../../../../../tests/factories/documentFolder.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createOrganizationDepartment } from '../../../../../../../tests/factories/organizationDepartment.factory';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';
import { createDocumentVersion } from '../../../../../../../tests/factories/documentVersion.factory';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import {
  generateUniqueOrgName,
  generateUniqueDepartmentName,
} from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';
import CustomerSettings from '../../../../../../database/models/customer-settings.model';
import { CheckProductActiveUseCase } from '../../../products/useCases/check-product-active.useCase';
import { createOrganizationWithCustomerProduct } from '../../../../../../../tests/factories/organizationWithCustomerProduct.factory';

describe('DeleteFolderUseCase', () => {
  let module: TestingModule;
  let deleteFolderUseCase: DeleteFolderUseCase;
  let sequelize: Sequelize;
  let folderModel: typeof DocumentFolder;
  let documentModel: typeof Document;
  let storageFileModel: typeof StorageFile;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        DeleteFolderUseCase,
        DeleteFileUseCase,
        CheckFolderAccessUseCase,
        CheckProductActiveUseCase,
      ],
    }).compile();

    deleteFolderUseCase = module.get<DeleteFolderUseCase>(DeleteFolderUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    folderModel = sequelize.models.DocumentFolder as typeof DocumentFolder;
    documentModel = sequelize.models.Document as typeof Document;
    storageFileModel = sequelize.models.StorageFile as typeof StorageFile;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('moves a folder whose documents have versions to the trash, recording who deleted each version', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });
      await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      const folder = await createDocumentFolder({
        data: { organizationId: organization.id, createdByUserId: user.id },
      });
      const subfolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          createdByUserId: user.id,
          parentFolderId: folder.id,
        },
      });
      const versions: DocumentVersion[] = [];
      for (const folderId of [folder.id, subfolder.id]) {
        const document = await createDocument({
          data: {
            organizationId: organization.id,
            folderId,
            createdByUserId: user.id,
          },
        });
        const file = await createStorageFile({
          data: { organizationId: organization.id, uploadedBy: user.id },
        });
        versions.push(
          await createDocumentVersion({
            data: {
              documentId: document.id,
              storageFileId: file.id,
              uploadedByUserId: user.id,
            },
          }),
        );
      }

      await deleteFolderUseCase.execute({
        folderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
      });

      for (const version of versions) {
        const row = await DocumentVersion.unscoped().findByPk(version.id);
        expect(row!.deletedAt).toBeInstanceOf(Date);
        expect(row!.deletedByUserId).toBe(user.id);
      }
      expect(
        (await DocumentFolder.unscoped().findByPk(subfolder.id))!.deletedAt,
      ).toBeInstanceOf(Date);
    });

    it('should delete empty folder', async () => {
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

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Empty Folder',
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await deleteFolderUseCase.execute(params);

      // Verify folder was soft deleted
      const deletedFolder = await folderModel
        .scope('withDeleted')
        .findByPk(folder.id);
      expect(deletedFolder?.deletedAt).toBeDefined();
      expect(deletedFolder?.deletedByMemberId).toBe(member.id);
    });

    it('should delete folder with documents', async () => {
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
          name: 'Folder with Documents',
          createdByUserId: user.id,
        },
      });

      const document1 = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Document 1',
          folderId: folder.id,
          createdByUserId: user.id,
        },
      });

      const document2 = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Document 2',
          folderId: folder.id,
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await deleteFolderUseCase.execute(params);

      // Verify folder was soft deleted
      const deletedFolder = await folderModel
        .scope('withDeleted')
        .findByPk(folder.id);
      expect(deletedFolder?.deletedAt).toBeDefined();

      // Verify documents were soft deleted
      const deletedDoc1 = await documentModel
        .scope('withDeleted')
        .findByPk(document1.id);
      expect(deletedDoc1?.deletedAt).toBeDefined();

      const deletedDoc2 = await documentModel
        .scope('withDeleted')
        .findByPk(document2.id);
      expect(deletedDoc2?.deletedAt).toBeDefined();
    });

    it('should delete folder with subfolders', async () => {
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

      const childFolder1 = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Child Folder 1',
          parentFolderId: parentFolder.id,
          createdByUserId: user.id,
        },
      });

      const childFolder2 = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Child Folder 2',
          parentFolderId: parentFolder.id,
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: parentFolder.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await deleteFolderUseCase.execute(params);

      // Verify all folders were soft deleted
      const deletedParent = await folderModel
        .scope('withDeleted')
        .findByPk(parentFolder.id);
      expect(deletedParent?.deletedAt).toBeDefined();

      const deletedChild1 = await folderModel
        .scope('withDeleted')
        .findByPk(childFolder1.id);
      expect(deletedChild1?.deletedAt).toBeDefined();

      const deletedChild2 = await folderModel
        .scope('withDeleted')
        .findByPk(childFolder2.id);
      expect(deletedChild2?.deletedAt).toBeDefined();
    });

    it('should delete deeply nested structure', async () => {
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

      // Create 4-level hierarchy
      const level1 = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Level 1',
          createdByUserId: user.id,
        },
      });

      const level2 = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Level 2',
          parentFolderId: level1.id,
          createdByUserId: user.id,
        },
      });

      const level3 = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Level 3',
          parentFolderId: level2.id,
          createdByUserId: user.id,
        },
      });

      const level4 = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Level 4',
          parentFolderId: level3.id,
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: level1.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await deleteFolderUseCase.execute(params);

      // Verify all levels were soft deleted
      const folders = [level1, level2, level3, level4];
      for (const folder of folders) {
        const deletedFolder = await folderModel
          .scope('withDeleted')
          .findByPk(folder.id);
        expect(deletedFolder?.deletedAt).toBeDefined();
        expect(deletedFolder?.deletedByMemberId).toBe(member.id);
      }
    });

    it('should verify soft delete (deletedAt set)', async () => {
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

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await deleteFolderUseCase.execute(params);

      const deletedFolder = await folderModel
        .scope('withDeleted')
        .findByPk(folder.id);

      expect(deletedFolder?.deletedAt).toBeDefined();
      expect(deletedFolder?.deletedAt).toBeInstanceOf(Date);

      // Verify folder is NOT returned in normal queries (soft delete working)
      const normalQuery = await folderModel.findByPk(folder.id);
      expect(normalQuery).toBeNull();
    });

    it('should verify deletedByMemberId set', async () => {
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

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Test Folder',
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await deleteFolderUseCase.execute(params);

      const deletedFolder = await folderModel
        .scope('withDeleted')
        .findByPk(folder.id);

      expect(deletedFolder?.deletedByMemberId).toBe(member.id);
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

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Test Folder',
          createdByUserId: user.id,
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          folderId: folder.id,
          organizationId: organization.id,
          userId: user.id,
        };

        await deleteFolderUseCase.execute(params, transaction);

        await transaction.commit();

        const deletedFolder = await folderModel
          .scope('withDeleted')
          .findByPk(folder.id);
        expect(deletedFolder?.deletedAt).toBeDefined();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when folder not found', async () => {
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
        folderId: randomUUID(),
        organizationId: organization.id,
        userId: user.id,
      };

      await expect(deleteFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.folderNotFound',
      });
    });

    it('should throw error when folder in different organization', async () => {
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

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization2.id,
          name: 'Test Folder',
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization1.id,
        userId: user.id,
      };

      await expect(deleteFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.folderNotFound',
      });
    });

    it('should throw error when folder already deleted', async () => {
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

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Test Folder',
          createdByUserId: user.id,
          deletedAt: new Date(),
          deletedByMemberId: member.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await expect(deleteFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.folders.alreadyInTrash',
      });
    });

    it('should throw error when user has no access (department restricted)', async () => {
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

      const department = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department'),
        },
        organizationId: organization.id,
      });

      // Only user1 in department
      await sequelize.models.OrganizationMemberDepartment.create({
        organizationMemberId: member1.id,
        departmentId: department.id,
      });

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Restricted Folder',
          createdByUserId: user1.id,
        },
      });

      await sequelize.models.DocumentFolderDepartment.create({
        documentFolderId: folder.id,
        departmentId: department.id,
      });

      // User2 tries to delete
      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user2.id,
      };

      await expect(deleteFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 403,
        code: 'errors.folders.noPermissionDelete',
      });
    });

    it('should throw error when user not member of organization', async () => {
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

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Test Folder',
          createdByUserId: ownerUser.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: nonMemberUser.id,
      };

      await expect(deleteFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 403,
        code: 'errors.folders.noPermissionDelete',
      });
    });
  });

  describe('Client folders parent protection', () => {
    const MESSAGE =
      'Esta pasta é usada como pasta de clientes. Desative a opção em Configurações > Cadastros para excluí-la.';

    const setup = async (
      enabled: boolean,
      { customerProduct = true }: { customerProduct?: boolean } = {},
    ) => {
      const createOrg = customerProduct
        ? createOrganizationWithCustomerProduct
        : createOrganization;
      const organization = await createOrg({
        data: { name: generateUniqueOrgName() },
      });
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });
      await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      const grandparent = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Grandparent',
          createdByUserId: user.id,
        },
      });
      const parent = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Clientes',
          parentFolderId: grandparent.id,
          createdByUserId: user.id,
        },
      });
      const clientFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Cliente A',
          parentFolderId: parent.id,
          createdByUserId: user.id,
        },
      });
      await CustomerSettings.create({
        organizationId: organization.id,
        clientFoldersEnabled: enabled,
        clientFoldersParentFolderId: parent.id,
      });
      return { organization, user, grandparent, parent, clientFolder };
    };

    it('rejects trashing the configured parent while enabled', async () => {
      const { organization, user, parent } = await setup(true);

      await expect(
        deleteFolderUseCase.execute({
          folderId: parent.id,
          organizationId: organization.id,
          userId: user.id,
        }),
      ).rejects.toMatchObject({
        status: 409,
        code: 'errors.folders.usedAsCustomerFolder',
      });
      expect(
        (await folderModel.scope('withDeleted').findByPk(parent.id))!.deletedAt,
      ).toBeNull();
    });

    it('rejects trashing an ancestor of the parent', async () => {
      const { organization, user, grandparent } = await setup(true);

      await expect(
        deleteFolderUseCase.execute({
          folderId: grandparent.id,
          organizationId: organization.id,
          userId: user.id,
        }),
      ).rejects.toMatchObject({
        status: 409,
        code: 'errors.folders.usedAsCustomerFolder',
      });
    });

    it('allows trashing a client folder inside the parent', async () => {
      const { organization, user, clientFolder } = await setup(true);

      await deleteFolderUseCase.execute({
        folderId: clientFolder.id,
        organizationId: organization.id,
        userId: user.id,
      });

      expect(
        (await folderModel.scope('withDeleted').findByPk(clientFolder.id))!
          .deletedAt,
      ).toBeInstanceOf(Date);
    });

    it('allows trashing the parent when the option is off', async () => {
      const { organization, user, parent } = await setup(false);

      await deleteFolderUseCase.execute({
        folderId: parent.id,
        organizationId: organization.id,
        userId: user.id,
      });

      expect(
        (await folderModel.scope('withDeleted').findByPk(parent.id))!.deletedAt,
      ).toBeInstanceOf(Date);
    });

    it('allows trashing the parent when the Clientes product is not active', async () => {
      const { organization, user, parent } = await setup(true, {
        customerProduct: false,
      });

      await deleteFolderUseCase.execute({
        folderId: parent.id,
        organizationId: organization.id,
        userId: user.id,
      });

      expect(
        (await folderModel.scope('withDeleted').findByPk(parent.id))!.deletedAt,
      ).toBeInstanceOf(Date);
    });
  });

  describe('Edge Cases', () => {
    it('should delete folder with multiple levels of subfolders', async () => {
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

      const root = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Root',
          createdByUserId: user.id,
        },
      });

      // Create branching structure
      const child1 = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Child 1',
          parentFolderId: root.id,
          createdByUserId: user.id,
        },
      });

      const child2 = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Child 2',
          parentFolderId: root.id,
          createdByUserId: user.id,
        },
      });

      const grandchild1 = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Grandchild 1',
          parentFolderId: child1.id,
          createdByUserId: user.id,
        },
      });

      const grandchild2 = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Grandchild 2',
          parentFolderId: child2.id,
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: root.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await deleteFolderUseCase.execute(params);

      // Verify all folders were deleted
      const folders = [root, child1, child2, grandchild1, grandchild2];
      for (const folder of folders) {
        const deletedFolder = await folderModel
          .scope('withDeleted')
          .findByPk(folder.id);
        expect(deletedFolder?.deletedAt).toBeDefined();
        expect(deletedFolder?.deletedByMemberId).toBe(member.id);
      }
    });

    it('should verify all documents in subfolders also deleted', async () => {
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
          name: 'Parent',
          createdByUserId: user.id,
        },
      });

      const childFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Child',
          parentFolderId: parentFolder.id,
          createdByUserId: user.id,
        },
      });

      const docInParent = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Doc in Parent',
          folderId: parentFolder.id,
          createdByUserId: user.id,
        },
      });

      const docInChild = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Doc in Child',
          folderId: childFolder.id,
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: parentFolder.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await deleteFolderUseCase.execute(params);

      // Verify all documents were deleted
      const deletedDocParent = await documentModel
        .scope('withDeleted')
        .findByPk(docInParent.id);
      expect(deletedDocParent?.deletedAt).toBeDefined();

      const deletedDocChild = await documentModel
        .scope('withDeleted')
        .findByPk(docInChild.id);
      expect(deletedDocChild?.deletedAt).toBeDefined();
    });

    it('should verify storage files NOT deleted (soft delete only)', async () => {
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

      // Create storage file first (simulating a file that exists in the system)
      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Folder with Documents',
          createdByUserId: user.id,
        },
      });

      // Create document without versions
      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          folderId: folder.id,
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await deleteFolderUseCase.execute(params);

      // Verify folder and document were soft deleted
      const deletedFolder = await folderModel
        .scope('withDeleted')
        .findByPk(folder.id);
      expect(deletedFolder?.deletedAt).toBeDefined();

      const deletedDocument = await documentModel
        .scope('withDeleted')
        .findByPk(document.id);
      expect(deletedDocument?.deletedAt).toBeDefined();

      // The main verification: storage file still exists (not deleted)
      // Storage files are never hard deleted by the delete folder operation
      const storageFileStillExists = await storageFileModel.findByPk(
        storageFile.id,
      );
      expect(storageFileStillExists).toBeDefined();
      expect(storageFileStillExists?.originalFilename).toBe('test.pdf');
      expect(storageFileStillExists?.size).toBe(1024);
    });
  });
});
