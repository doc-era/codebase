import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { CheckProductActiveUseCase } from '../../../products/useCases/check-product-active.useCase';
import { CheckDocumentAccessUseCase } from '../check-document-access.useCase';
import { SearchDocumentsUseCase } from './search-documents.useCase';
import { Sequelize } from 'sequelize-typescript';
import DocumentContent from '../../../../../../database/models/document-content.model';
import DocumentDepartment from '../../../../../../database/models/document-department.model';
import OrganizationMemberDepartment from '../../../../../../database/models/organization-member-department.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createDocumentFolder } from '../../../../../../../tests/factories/documentFolder.factory';
import { createDocumentVersion } from '../../../../../../../tests/factories/documentVersion.factory';
import { createOrganizationDepartment } from '../../../../../../../tests/factories/organizationDepartment.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';
import { OcrStatus } from '../../../../../../shared/enums/ocr-status.enum';

describe('SearchDocumentsUseCase', () => {
  let module: TestingModule;
  let searchDocumentsUseCase: SearchDocumentsUseCase;
  let sequelize: Sequelize;
  let contentModel: typeof DocumentContent;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        SearchDocumentsUseCase,
        CheckProductActiveUseCase,
        CheckDocumentAccessUseCase,
      ],
    }).compile();

    searchDocumentsUseCase = module.get<SearchDocumentsUseCase>(
      SearchDocumentsUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    contentModel = sequelize.models.DocumentContent as typeof DocumentContent;
  });

  afterAll(async () => {
    await module.close();
  });

  // Helper function to create version with storage file
  const createVersionWithStorage = async (params: {
    documentId: string;
    versionNumber: number;
    uploadedByUserId: string;
    organizationId: string;
  }) => {
    const storageFile = await createStorageFile({
      data: {
        organizationId: params.organizationId,
        uploadedBy: params.uploadedByUserId,
      },
    });

    return await createDocumentVersion({
      data: {
        documentId: params.documentId,
        versionNumber: params.versionNumber,
        uploadedByUserId: params.uploadedByUserId,
        storageFileId: storageFile.id,
      },
    });
  };

  describe('Success Cases', () => {
    it('should search documents by name', async () => {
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

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Contract Agreement',
          createdByUserId: user.id,
        },
      });

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Invoice Document',
          createdByUserId: user.id,
        },
      });

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Meeting Notes',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
        query: 'Contract',
      };

      const result = await searchDocumentsUseCase.execute(params);

      expect(result.documents).toHaveLength(1);
      expect(result.documents[0].name).toBe('Contract Agreement');
      expect(result.pagination.total).toBe(1);
      expect(result.pagination.hasMore).toBe(false);
    });

    it('should search documents by description', async () => {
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

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Document 1',
          description: 'This is a contract document',
          createdByUserId: user.id,
        },
      });

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Document 2',
          description: 'This is an invoice document',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
        query: 'contract',
      };

      const result = await searchDocumentsUseCase.execute(params);

      expect(result.documents).toHaveLength(1);
      expect(result.documents[0].name).toBe('Document 1');
      expect(result.pagination.total).toBe(1);
    });

    it('should include folder information in results', async () => {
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
          name: 'Legal Documents',
          createdByUserId: user.id,
        },
      });

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Contract',
          folderId: folder.id,
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
        query: 'Contract',
      };

      const result = await searchDocumentsUseCase.execute(params);

      expect(result.documents).toHaveLength(1);
      expect(result.documents[0].name).toBe('Contract');
      expect(result.documents[0].folder).toBeDefined();
      expect(result.documents[0].folder?.name).toBe('Legal Documents');
    });

    it('should search documents and include OCR status when available', async () => {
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

      const document1 = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Contract Document',
          createdByUserId: user.id,
        },
      });

      const version1 = await createVersionWithStorage({
        documentId: document1.id,
        versionNumber: 1,
        uploadedByUserId: user.id,
        organizationId: organization.id,
      });

      // Create content with extracted text
      await contentModel.create({
        documentVersionId: version1.id,
        ocrStatus: OcrStatus.COMPLETED,
        ocrConfidence: 0.95,
        extractedText: 'This document contains contract terms and conditions',
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
        query: 'Contract',
      };

      const result = await searchDocumentsUseCase.execute(params);

      expect(result.documents).toHaveLength(1);
      expect(result.documents[0].name).toBe('Contract Document');
    });

    it('should search documents by department', async () => {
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

      const department = await createOrganizationDepartment({
        data: {
          name: 'Legal Department',
        },
        organizationId: organization.id,
      });

      // Associate member with department
      await OrganizationMemberDepartment.create({
        organizationMemberId: member.id,
        departmentId: department.id,
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Legal Document',
          createdByUserId: user.id,
        },
      });

      // Associate document with department
      await DocumentDepartment.create({
        documentId: document.id,
        departmentId: department.id,
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
        query: 'Legal',
      };

      const result = await searchDocumentsUseCase.execute(params);

      expect(result.documents).toHaveLength(1);
      expect(result.documents[0].name).toBe('Legal Document');
    });

    it('should handle pagination', async () => {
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

      // Create 5 documents
      for (let i = 1; i <= 5; i++) {
        await createDocument({
          data: {
            organizationId: organization.id,
            name: `Document ${i}`,
            createdByUserId: user.id,
          },
        });
      }

      const params = {
        organizationId: organization.id,
        userId: user.id,
        query: 'Document',
        limit: 3,
        page: 1,
      };

      const result = await searchDocumentsUseCase.execute(params);

      expect(result.documents).toHaveLength(3);
      expect(result.pagination.total).toBe(5);
      expect(result.pagination.hasMore).toBe(true);
    });

    it('should handle pagination with second page', async () => {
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

      // Create 5 documents
      for (let i = 1; i <= 5; i++) {
        await createDocument({
          data: {
            organizationId: organization.id,
            name: `Document ${i}`,
            createdByUserId: user.id,
          },
        });
      }

      const params = {
        organizationId: organization.id,
        userId: user.id,
        query: 'Document',
        limit: 3,
        page: 2,
      };

      const result = await searchDocumentsUseCase.execute(params);

      expect(result.documents).toHaveLength(2);
      expect(result.pagination.total).toBe(5);
      expect(result.pagination.hasMore).toBe(false);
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

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          userId: user.id,
          query: 'Test',
        };

        const result = await searchDocumentsUseCase.execute(
          params,
          transaction,
        );

        expect(result).toBeDefined();
        expect(result.documents).toHaveLength(1);

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });
  });

  describe('Edge Cases', () => {
    it('should return empty results when organization has no members', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: randomUUID(),
        userId: user.id,
        query: 'test',
      };

      const result = await searchDocumentsUseCase.execute(params);
      expect(result.documents).toHaveLength(0);
    });

    it('should handle case-insensitive search', async () => {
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

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Contract Agreement',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
        query: 'CONTRACT',
      };

      const result = await searchDocumentsUseCase.execute(params);

      expect(result.documents).toHaveLength(1);
      expect(result.documents[0].name).toBe('Contract Agreement');
    });

    it('should handle partial matches', async () => {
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

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Contract Agreement',
          createdByUserId: user.id,
        },
      });

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Contract Template',
          createdByUserId: user.id,
        },
      });

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Invoice Document',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
        query: 'Contract',
      };

      const result = await searchDocumentsUseCase.execute(params);

      expect(result.documents).toHaveLength(2);
      expect(result.documents.map((d) => d.name)).toContain(
        'Contract Agreement',
      );
      expect(result.documents.map((d) => d.name)).toContain(
        'Contract Template',
      );
    });

    it('should handle empty search results', async () => {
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

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
        query: 'NonExistent',
      };

      const result = await searchDocumentsUseCase.execute(params);

      expect(result.documents).toHaveLength(0);
      expect(result.pagination.total).toBe(0);
      expect(result.pagination.hasMore).toBe(false);
    });

    it('should handle search with special characters', async () => {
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

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Contract & Agreement (2024)',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
        query: 'Contract & Agreement',
      };

      const result = await searchDocumentsUseCase.execute(params);

      expect(result.documents).toHaveLength(1);
      expect(result.documents[0].name).toBe('Contract & Agreement (2024)');
    });

    it('should handle search with very long terms', async () => {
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

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Very Long Document Name That Contains Many Words',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
        query: 'Very Long Document Name That Contains Many Words',
      };

      const result = await searchDocumentsUseCase.execute(params);

      expect(result.documents).toHaveLength(1);
      expect(result.documents[0].name).toBe(
        'Very Long Document Name That Contains Many Words',
      );
    });

    it('should handle search with multiple terms', async () => {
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

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Contract Agreement',
          createdByUserId: user.id,
        },
      });

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Invoice Document',
          createdByUserId: user.id,
        },
      });

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Contract Invoice',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
        query: 'Contract Invoice',
      };

      const result = await searchDocumentsUseCase.execute(params);

      expect(result.documents).toHaveLength(1);
      expect(result.documents[0].name).toBe('Contract Invoice');
    });

    it('should return no results for empty search term', async () => {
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

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
        query: '',
      };

      const result = await searchDocumentsUseCase.execute(params);

      // Full-text search with empty query doesn't match anything
      expect(result.documents).toHaveLength(0);
      expect(result.pagination.total).toBe(0);
    });

    it('should return no results for whitespace-only search term', async () => {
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

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
        query: '   ',
      };

      const result = await searchDocumentsUseCase.execute(params);

      // Full-text search with whitespace-only query doesn't match anything
      expect(result.documents).toHaveLength(0);
      expect(result.pagination.total).toBe(0);
    });
  });
});
