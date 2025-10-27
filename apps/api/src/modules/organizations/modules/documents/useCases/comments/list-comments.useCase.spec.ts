import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { ListCommentsUseCase } from './list-comments.useCase';
import { Sequelize } from 'sequelize-typescript';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../../tests/factories/documentVersion.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createDocumentComment } from '../../../../../../../tests/factories/documentComment.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { ForbiddenException } from '@nestjs/common';
import { CheckDocumentAccessUseCase } from '../check-document-access.useCase';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';

describe('ListCommentsUseCase', () => {
  let module: TestingModule;
  let listCommentsUseCase: ListCommentsUseCase;
  let checkDocumentAccessUseCase: CheckDocumentAccessUseCase;
  let sequelize: Sequelize;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    listCommentsUseCase = module.get<ListCommentsUseCase>(ListCommentsUseCase);
    checkDocumentAccessUseCase = module.get<CheckDocumentAccessUseCase>(
      CheckDocumentAccessUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list all comments for a document', async () => {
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

      await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member.id,
          content: 'Comment 1',
        },
      });

      await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member.id,
          content: 'Comment 2',
        },
      });

      // Mock CheckDocumentAccessUseCase
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        userId: user.id,
      };

      const result = await listCommentsUseCase.execute(params);

      expect(result.comments).toHaveLength(2);
      expect(result.pagination.total).toBe(2);
      // Comments are ordered by createdAt DESC (newest first)
      expect(result.comments[0].content).toBe('Comment 2');
      expect(result.comments[1].content).toBe('Comment 1');
    });

    it('should filter comments by version', async () => {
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
          uploadedBy: user.id,
        },
      });

      const storageFile2 = await createStorageFile({
        data: {
          organizationId: organization.id,
          uploadedBy: user.id,
        },
      });

      const version1 = await createDocumentVersion({
        data: {
          documentId: document.id,
          versionNumber: 1,
          uploadedByUserId: user.id,
          storageFileId: storageFile1.id,
        },
      });

      const version2 = await createDocumentVersion({
        data: {
          documentId: document.id,
          versionNumber: 2,
          uploadedByUserId: user.id,
          storageFileId: storageFile2.id,
        },
      });

      await createDocumentComment({
        data: {
          documentId: document.id,
          documentVersionId: version1.id,
          authorMemberId: member.id,
          content: 'Comment on version 1',
        },
      });

      await createDocumentComment({
        data: {
          documentId: document.id,
          documentVersionId: version2.id,
          authorMemberId: member.id,
          content: 'Comment on version 2',
        },
      });

      // Mock CheckDocumentAccessUseCase
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        userId: user.id,
        documentVersionId: version1.id,
      };

      const result = await listCommentsUseCase.execute(params);

      expect(result.comments).toHaveLength(1);
      expect(result.comments[0].content).toBe('Comment on version 1');
      expect(result.comments[0].documentVersionId).toBe(version1.id);
    });

    it('should filter resolved comments', async () => {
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

      await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member.id,
          content: 'Unresolved comment',
          isResolved: false,
        },
      });

      await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member.id,
          content: 'Resolved comment',
          isResolved: true,
          resolvedByMemberId: member.id,
          resolvedAt: new Date(),
        },
      });

      // Mock CheckDocumentAccessUseCase
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        userId: user.id,
        isResolved: true,
      };

      const result = await listCommentsUseCase.execute(params);

      expect(result.comments).toHaveLength(1);
      expect(result.comments[0].content).toBe('Resolved comment');
      expect(result.comments[0].isResolved).toBe(true);
    });

    it('should filter unresolved comments', async () => {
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

      await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member.id,
          content: 'Unresolved comment',
          isResolved: false,
        },
      });

      await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member.id,
          content: 'Resolved comment',
          isResolved: true,
          resolvedByMemberId: member.id,
          resolvedAt: new Date(),
        },
      });

      // Mock CheckDocumentAccessUseCase
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        userId: user.id,
        isResolved: false,
      };

      const result = await listCommentsUseCase.execute(params);

      expect(result.comments).toHaveLength(1);
      expect(result.comments[0].content).toBe('Unresolved comment');
      expect(result.comments[0].isResolved).toBe(false);
    });

    it('should list only top-level comments', async () => {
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

      const parentComment = await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member.id,
          content: 'Parent comment',
        },
      });

      await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member.id,
          content: 'Reply comment',
          parentCommentId: parentComment.id,
        },
      });

      // Mock CheckDocumentAccessUseCase
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        userId: user.id,
      };

      const result = await listCommentsUseCase.execute(params);

      // Should only return parent comments, not replies
      expect(result.comments).toHaveLength(1);
      expect(result.comments[0].content).toBe('Parent comment');
      expect(result.comments[0].parentCommentId).toBeNull();
    });

    it('should support pagination', async () => {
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

      // Create 5 comments
      for (let i = 1; i <= 5; i++) {
        await createDocumentComment({
          data: {
            documentId: document.id,
            authorMemberId: member.id,
            content: `Comment ${i}`,
          },
        });
      }

      // Mock CheckDocumentAccessUseCase
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      // First page
      const params1 = {
        organizationId: organization.id,
        documentId: document.id,
        userId: user.id,
        limit: 2,
        offset: 0,
      };

      const result1 = await listCommentsUseCase.execute(params1);

      expect(result1.comments).toHaveLength(2);
      expect(result1.pagination.total).toBe(5);

      // Second page
      const params2 = {
        organizationId: organization.id,
        documentId: document.id,
        userId: user.id,
        limit: 2,
        offset: 2,
      };

      const result2 = await listCommentsUseCase.execute(params2);

      expect(result2.comments).toHaveLength(2);
      expect(result2.pagination.total).toBe(5);
    });

    it('should work with transaction', async () => {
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

      await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member.id,
          content: 'Test comment',
        },
      });

      // Mock CheckDocumentAccessUseCase
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          documentId: document.id,
          userId: user.id,
        };

        const result = await listCommentsUseCase.execute(params, transaction);

        expect(result.comments).toHaveLength(1);
        expect(result.pagination.total).toBe(1);

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when user has no access', async () => {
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

      // Mock CheckDocumentAccessUseCase to return no access
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: false,
        reason: 'No access',
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        userId: user.id,
      };

      await expect(listCommentsUseCase.execute(params)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('Edge Cases', () => {
    it('should return empty array when no comments', async () => {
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

      // Mock CheckDocumentAccessUseCase
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        userId: user.id,
      };

      const result = await listCommentsUseCase.execute(params);

      expect(result.comments).toHaveLength(0);
      expect(result.pagination.total).toBe(0);
    });

    it('should handle large offset', async () => {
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

      await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member.id,
          content: 'Comment 1',
        },
      });

      // Mock CheckDocumentAccessUseCase
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        userId: user.id,
        limit: 10,
        page: 11, // Page 11 with limit 10 means offset 100, which is beyond the 1 comment
      };

      const result = await listCommentsUseCase.execute(params);

      expect(result.comments).toHaveLength(0);
      expect(result.pagination.total).toBe(1); // Total should still be 1
    });
  });
});
