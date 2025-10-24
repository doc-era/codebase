import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { CheckDocumentAccessUseCase } from './check-document-access.useCase';
import { Sequelize } from 'sequelize-typescript';
import Document from '../../../../../database/models/document.model';
import DocumentFolder from '../../../../../database/models/document-folder.model';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { createDocumentFolder } from '../../../../../../tests/factories/documentFolder.factory';
import { createOrganizationDepartment } from '../../../../../../tests/factories/organizationDepartment.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { appendMemberToDepartment } from '../../../../../../tests/factories/organizationMemberDepartment.factory';
import { createDocumentDepartment } from '../../../../../../tests/factories/documentDepartment.factory';
import { createDocumentFolderDepartment } from '../../../../../../tests/factories/documentFolderDepartment.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import {
  generateUniqueOrgName,
  generateUniqueDepartmentName,
} from '../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';

describe('CheckDocumentAccessUseCase', () => {
  let module: TestingModule;
  let checkDocumentAccessUseCase: CheckDocumentAccessUseCase;
  let sequelize: Sequelize;
  let _documentModel: typeof Document;
  let folderModel: typeof DocumentFolder;
  let _memberModel: typeof OrganizationMember;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    checkDocumentAccessUseCase = module.get<CheckDocumentAccessUseCase>(
      CheckDocumentAccessUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    _documentModel = sequelize.models.Document as typeof Document;
    folderModel = sequelize.models.DocumentFolder as typeof DocumentFolder;
    _memberModel = sequelize.models
      .OrganizationMember as typeof OrganizationMember;
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should grant access when user is in document department', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const _member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const department = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department'),
        },
        organizationId: organization.id,
      });

      await appendMemberToDepartment({
        memberId: _member.id,
        departmentId: department.id,
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      await createDocumentDepartment({
        data: {
          documentId: document.id,
          departmentId: department.id,
        },
      });

      const params = {
        documentId: document.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkDocumentAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(true);
      expect(result.reason).toBe('Acesso direto ao departamento do documento');
    });

    it('should grant access via folder department (1 level)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const _member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const department = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department'),
        },
        organizationId: organization.id,
      });

      await appendMemberToDepartment({
        memberId: _member.id,
        departmentId: department.id,
      });

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Test Folder',
          createdByUserId: user.id,
        },
      });

      await createDocumentFolderDepartment({
        data: {
          documentFolderId: folder.id,
          departmentId: department.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          folderId: folder.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const params = {
        documentId: document.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkDocumentAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(true);
      expect(result.reason).toBe('Acesso através do departamento da pasta pai');
    });

    it('should grant access via parent folder department (2+ levels)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const _member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const department = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department'),
        },
        organizationId: organization.id,
      });

      await appendMemberToDepartment({
        memberId: _member.id,
        departmentId: department.id,
      });

      const parentFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Parent Folder',
          createdByUserId: user.id,
        },
      });

      await createDocumentFolderDepartment({
        data: {
          documentFolderId: parentFolder.id,
          departmentId: department.id,
        },
      });

      const childFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          parentFolderId: parentFolder.id,
          name: 'Child Folder',
          createdByUserId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          folderId: childFolder.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const params = {
        documentId: document.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkDocumentAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(true);
      expect(result.reason).toBe('Acesso através do departamento da pasta pai');
    });

    it('should grant access when no departments assigned (visible to all)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const _member = await createOrganizationMember({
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
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkDocumentAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(true);
      expect(result.reason).toBe(
        'Documento e pastas não têm departamentos (visível para todos)',
      );
    });

    it('should grant access with multiple departments (user in one)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const _member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const departmentA = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department A'),
        },
        organizationId: organization.id,
      });

      const departmentB = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department B'),
        },
        organizationId: organization.id,
      });

      const departmentC = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department C'),
        },
        organizationId: organization.id,
      });

      await appendMemberToDepartment({
        memberId: _member.id,
        departmentId: departmentB.id,
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      await Promise.all([
        createDocumentDepartment({
          data: {
            documentId: document.id,
            departmentId: departmentA.id,
          },
        }),
        createDocumentDepartment({
          data: {
            documentId: document.id,
            departmentId: departmentB.id,
          },
        }),
        createDocumentDepartment({
          data: {
            documentId: document.id,
            departmentId: departmentC.id,
          },
        }),
      ]);

      const params = {
        documentId: document.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkDocumentAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(true);
      expect(result.reason).toBe('Acesso direto ao departamento do documento');
    });

    it('should work with transaction', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const _member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const department = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department'),
        },
        organizationId: organization.id,
      });

      await appendMemberToDepartment({
        memberId: _member.id,
        departmentId: department.id,
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      await createDocumentDepartment({
        data: {
          documentId: document.id,
          departmentId: department.id,
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          documentId: document.id,
          userId: user.id,
          organizationId: organization.id,
        };

        const result = await checkDocumentAccessUseCase.execute(
          params,
          transaction,
        );

        expect(result.hasAccess).toBe(true);
        expect(result.reason).toBe(
          'Acesso direto ao departamento do documento',
        );

        await transaction.commit();
      } catch {
        await transaction.rollback();
      }
    });
  });

  describe('Failure Cases', () => {
    it('should deny access when document not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const params = {
        documentId: randomUUID(),
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkDocumentAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(false);
      expect(result.reason).toBe('Documento não encontrado');
    });

    it('should deny access when document in different organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization1.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const params = {
        documentId: document.id,
        userId: user.id,
        organizationId: organization2.id, // Different organization
      };

      const result = await checkDocumentAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(false);
      expect(result.reason).toBe('Documento não encontrado');
    });

    it('should deny access when user not a member of organization', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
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
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkDocumentAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(false);
      expect(result.reason).toBe('Usuário não é membro desta organização');
    });

    it('should deny access when user not in document department', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const _member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const departmentA = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department A'),
        },
        organizationId: organization.id,
      });

      const departmentB = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department B'),
        },
        organizationId: organization.id,
      });

      await appendMemberToDepartment({
        memberId: _member.id,
        departmentId: departmentA.id,
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      await createDocumentDepartment({
        data: {
          documentId: document.id,
          departmentId: departmentB.id, // Different department
        },
      });

      const params = {
        documentId: document.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkDocumentAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(false);
      expect(result.reason).toBe(
        'Usuário não está no departamento do documento',
      );
    });

    it('should deny access when user not in folder department', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const _member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const departmentA = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department A'),
        },
        organizationId: organization.id,
      });

      const departmentB = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department B'),
        },
        organizationId: organization.id,
      });

      await appendMemberToDepartment({
        memberId: _member.id,
        departmentId: departmentA.id,
      });

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Test Folder',
          createdByUserId: user.id,
        },
      });

      await createDocumentFolderDepartment({
        data: {
          documentFolderId: folder.id,
          departmentId: departmentB.id, // Different department
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          folderId: folder.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const params = {
        documentId: document.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkDocumentAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(false);
      expect(result.reason).toBe(
        'Usuário não está no departamento da pasta pai',
      );
    });

    it('should deny access when user not in any required department', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const _member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const departmentA = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department A'),
        },
        organizationId: organization.id,
      });

      const departmentB = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department B'),
        },
        organizationId: organization.id,
      });

      const departmentC = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department C'),
        },
        organizationId: organization.id,
      });

      await appendMemberToDepartment({
        memberId: _member.id,
        departmentId: departmentC.id,
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      await Promise.all([
        createDocumentDepartment({
          data: {
            documentId: document.id,
            departmentId: departmentA.id,
          },
        }),
        createDocumentDepartment({
          data: {
            documentId: document.id,
            departmentId: departmentB.id,
          },
        }),
      ]);

      const params = {
        documentId: document.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkDocumentAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(false);
      expect(result.reason).toBe(
        'Usuário não está no departamento do documento',
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle deep folder hierarchy (5+ levels)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const _member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const department = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department'),
        },
        organizationId: organization.id,
      });

      await appendMemberToDepartment({
        memberId: _member.id,
        departmentId: department.id,
      });

      // Create deep folder hierarchy
      const folder1 = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Folder 1',
          createdByUserId: user.id,
        },
      });

      const folder2 = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          parentFolderId: folder1.id,
          name: 'Folder 2',
          createdByUserId: user.id,
        },
      });

      const folder3 = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          parentFolderId: folder2.id,
          name: 'Folder 3',
          createdByUserId: user.id,
        },
      });

      const folder4 = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          parentFolderId: folder3.id,
          name: 'Folder 4',
          createdByUserId: user.id,
        },
      });

      const folder5 = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          parentFolderId: folder4.id,
          name: 'Folder 5',
          createdByUserId: user.id,
        },
      });

      await createDocumentFolderDepartment({
        data: {
          documentFolderId: folder5.id,
          departmentId: department.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          folderId: folder5.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const params = {
        documentId: document.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkDocumentAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(true);
      expect(result.reason).toBe('Acesso através do departamento da pasta pai');
    });

    it('should handle user in multiple departments, document requires one', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const _member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const departmentA = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department A'),
        },
        organizationId: organization.id,
      });

      const departmentB = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department B'),
        },
        organizationId: organization.id,
      });

      const departmentC = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department C'),
        },
        organizationId: organization.id,
      });

      await Promise.all([
        appendMemberToDepartment({
          memberId: _member.id,
          departmentId: departmentA.id,
        }),
        appendMemberToDepartment({
          memberId: _member.id,
          departmentId: departmentB.id,
        }),
        appendMemberToDepartment({
          memberId: _member.id,
          departmentId: departmentC.id,
        }),
      ]);

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      await createDocumentDepartment({
        data: {
          documentId: document.id,
          departmentId: departmentB.id,
        },
      });

      const params = {
        documentId: document.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkDocumentAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(true);
      expect(result.reason).toBe('Acesso direto ao departamento do documento');
    });

    it('should handle mixed hierarchy (some folders with depts, some without)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const _member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const department = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department'),
        },
        organizationId: organization.id,
      });

      await appendMemberToDepartment({
        memberId: _member.id,
        departmentId: department.id,
      });

      const folder1 = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Folder 1 (no dept)',
          createdByUserId: user.id,
        },
      });

      const folder2 = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          parentFolderId: folder1.id,
          name: 'Folder 2 (with dept)',
          createdByUserId: user.id,
        },
      });

      await createDocumentFolderDepartment({
        data: {
          documentFolderId: folder2.id,
          departmentId: department.id,
        },
      });

      const _folder3 = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          parentFolderId: folder2.id,
          name: 'Folder 3 (no dept)',
          createdByUserId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          folderId: folder2.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const params = {
        documentId: document.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkDocumentAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(true);
      expect(result.reason).toBe('Acesso através do departamento da pasta pai');
    });

    it('should handle document in root folder (no parent)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const _member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Root Folder',
          createdByUserId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          folderId: folder.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const params = {
        documentId: document.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkDocumentAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(true);
      expect(result.reason).toBe(
        'Documento e pastas não têm departamentos (visível para todos)',
      );
    });

    it('should handle user with no departments in organization', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const _member = await createOrganizationMember({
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
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkDocumentAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(true);
      expect(result.reason).toBe(
        'Documento e pastas não têm departamentos (visível para todos)',
      );
    });

    it('should handle document with departments AND in folder with departments', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const _member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const departmentA = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department A'),
        },
        organizationId: organization.id,
      });

      const departmentB = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department B'),
        },
        organizationId: organization.id,
      });

      await appendMemberToDepartment({
        memberId: _member.id,
        departmentId: departmentA.id,
      });

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Test Folder',
          createdByUserId: user.id,
        },
      });

      await createDocumentFolderDepartment({
        data: {
          documentFolderId: folder.id,
          departmentId: departmentB.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          folderId: folder.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      await createDocumentDepartment({
        data: {
          documentId: document.id,
          departmentId: departmentA.id,
        },
      });

      const params = {
        documentId: document.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkDocumentAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(true);
      expect(result.reason).toBe('Acesso direto ao departamento do documento');
    });

    it('should handle folder deleted but document still references it', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const _member = await createOrganizationMember({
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
          folderId: folder.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      // Delete the folder
      await folderModel.destroy({ where: { id: folder.id } });

      const params = {
        documentId: document.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkDocumentAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(true);
      expect(result.reason).toBe(
        'Documento e pastas não têm departamentos (visível para todos)',
      );
    });
  });
});
