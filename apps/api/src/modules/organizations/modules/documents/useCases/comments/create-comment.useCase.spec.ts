import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { CreateCommentUseCase } from './create-comment.useCase';
import { Sequelize } from 'sequelize-typescript';
import DocumentComment from '../../../../../../database/models/document-comment.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../../tests/factories/documentVersion.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createDocumentComment } from '../../../../../../../tests/factories/documentComment.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { CheckDocumentAccessUseCase } from '../check-document-access.useCase';
import { EventsModule } from '../../../../../events/events.module';
import { MockEventsModule } from '../../../../../../../tests/mocks/events.mockModule';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';

describe('CreateCommentUseCase', () => {
  let module: TestingModule;
  let createCommentUseCase: CreateCommentUseCase;
  let checkDocumentAccessUseCase: CheckDocumentAccessUseCase;
  let sequelize: Sequelize;
  let commentModel: typeof DocumentComment;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    createCommentUseCase =
      module.get<CreateCommentUseCase>(CreateCommentUseCase);
    checkDocumentAccessUseCase = module.get<CheckDocumentAccessUseCase>(
      CheckDocumentAccessUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    commentModel = sequelize.models.DocumentComment as typeof DocumentComment;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should create comment with minimal data (content only)', async () => {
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

      // Mock CheckDocumentAccessUseCase
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        userId: user.id,
        content: 'This is a test comment',
      };

      const result = await createCommentUseCase.execute(params);

      expect(result).toMatchObject({
        id: expect.any(String),
        documentId: document.id,
        content: 'This is a test comment',
        parentCommentId: null,
        documentVersionId: null,
        isResolved: false,
        mentions: [],
        author: {
          id: member.id,
          name: `${user.firstName} ${user.lastName}`,
          email: user.email,
        },
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      });

      // Verify comment was created in database
      const comment = await commentModel.findByPk(result.id);
      expect(comment).toBeDefined();
      expect(comment?.content).toBe('This is a test comment');
      expect(comment?.isResolved).toBe(false);
    });

    it('should create comment with version', async () => {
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

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
        },
      });

      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          versionNumber: 1,
          uploadedByUserId: user.id,
          storageFileId: storageFile.id,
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
        content: 'Comment on specific version',
        documentVersionId: version.id,
      };

      const result = await createCommentUseCase.execute(params);

      expect(result.documentVersionId).toBe(version.id);

      const comment = await commentModel.findByPk(result.id);
      expect(comment?.documentVersionId).toBe(version.id);
    });

    it('should create reply comment', async () => {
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

      // Mock CheckDocumentAccessUseCase
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        userId: user.id,
        content: 'This is a reply',
        parentCommentId: parentComment.id,
      };

      const result = await createCommentUseCase.execute(params);

      expect(result.parentCommentId).toBe(parentComment.id);

      const comment = await commentModel.findByPk(result.id);
      expect(comment?.parentCommentId).toBe(parentComment.id);
    });

    it('should extract mentions from content', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user1 = await createUser({
        data: { email: generateUniqueEmail('user1') },
      });

      const user2 = await createUser({
        data: { email: generateUniqueEmail('user2') },
      });

      const _member1 = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user1.id,
        },
      });

      const member2 = await createOrganizationMember({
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

      // Mock CheckDocumentAccessUseCase
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        userId: user1.id,
        content: `Hey @[User 2](${member2.id}), can you review this?`,
      };

      const result = await createCommentUseCase.execute(params);

      expect(result.mentions).toContain(member2.id);

      const comment = await commentModel.findByPk(result.id);
      expect(comment?.mentions).toContain(member2.id);
    });

    it('should extract multiple mentions from content', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user1 = await createUser({
        data: { email: generateUniqueEmail('user1') },
      });

      const user2 = await createUser({
        data: { email: generateUniqueEmail('user2') },
      });

      const user3 = await createUser({
        data: { email: generateUniqueEmail('user3') },
      });

      const _member1 = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user1.id,
        },
      });

      const member2 = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user2.id,
        },
      });

      const member3 = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user3.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user1.id,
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
        userId: user1.id,
        content: `Hey @[User 2](${member2.id}) and @[User 3](${member3.id}), can you both review this?`,
      };

      const result = await createCommentUseCase.execute(params);

      expect(result.mentions).toHaveLength(2);
      expect(result.mentions).toContain(member2.id);
      expect(result.mentions).toContain(member3.id);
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

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          documentId: document.id,
          userId: user.id,
          content: 'Comment with transaction',
        };

        const result = await createCommentUseCase.execute(params, transaction);

        expect(result).toBeDefined();
        expect(result.content).toBe('Comment with transaction');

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

      const _member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: randomUUID(),
        userId: user.id,
        content: 'Test comment',
      };

      await expect(createCommentUseCase.execute(params)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should throw error when user has no access', async () => {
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

      // Mock CheckDocumentAccessUseCase to return no access
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: false,
        reason: 'No access',
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        userId: user.id,
        content: 'Test comment',
      };

      await expect(createCommentUseCase.execute(params)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should throw error when document version not found', async () => {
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

      // Mock CheckDocumentAccessUseCase
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        userId: user.id,
        content: 'Test comment',
        documentVersionId: randomUUID(),
      };

      await expect(createCommentUseCase.execute(params)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw error when parent comment not found', async () => {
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

      // Mock CheckDocumentAccessUseCase
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        userId: user.id,
        content: 'Test comment',
        parentCommentId: randomUUID(),
      };

      await expect(createCommentUseCase.execute(params)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw error when parent comment belongs to different document', async () => {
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

      const document1 = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Document 1',
          createdByUserId: user.id,
        },
      });

      const document2 = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Document 2',
          createdByUserId: user.id,
        },
      });

      const parentComment = await createDocumentComment({
        data: {
          documentId: document1.id,
          authorMemberId: member.id,
          content: 'Parent comment',
        },
      });

      // Mock CheckDocumentAccessUseCase
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        organizationId: organization.id,
        documentId: document2.id,
        userId: user.id,
        content: 'Test comment',
        parentCommentId: parentComment.id,
      };

      await expect(createCommentUseCase.execute(params)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty mentions array', async () => {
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

      // Mock CheckDocumentAccessUseCase
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        userId: user.id,
        content: 'Comment with no mentions',
      };

      const result = await createCommentUseCase.execute(params);

      expect(result.mentions).toEqual([]);
    });

    it('should handle duplicate mentions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user1 = await createUser({
        data: { email: generateUniqueEmail('user1') },
      });

      const user2 = await createUser({
        data: { email: generateUniqueEmail('user2') },
      });

      const _member1 = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user1.id,
        },
      });

      const member2 = await createOrganizationMember({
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

      // Mock CheckDocumentAccessUseCase
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        userId: user1.id,
        content: `Hey @[User 2](${member2.id}), as @[User 2](${member2.id}) said, can you review?`,
      };

      const result = await createCommentUseCase.execute(params);

      // Should only have unique mentions
      expect(result.mentions).toHaveLength(1);
      expect(result.mentions).toContain(member2.id);
    });

    it('should handle markdown formatting in content', async () => {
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

      // Mock CheckDocumentAccessUseCase
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        userId: user.id,
        content: '**Bold text**, *italic text*, and `code`',
      };

      const result = await createCommentUseCase.execute(params);

      expect(result.content).toBe('**Bold text**, *italic text*, and `code`');

      const comment = await commentModel.findByPk(result.id);
      expect(comment?.content).toBe('**Bold text**, *italic text*, and `code`');
    });
  });
});
