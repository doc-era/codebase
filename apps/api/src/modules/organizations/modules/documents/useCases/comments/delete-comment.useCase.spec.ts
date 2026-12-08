import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { DeleteCommentUseCase } from './delete-comment.useCase';
import { Sequelize } from 'sequelize-typescript';
import DocumentComment from '../../../../../../database/models/document-comment.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createDocumentComment } from '../../../../../../../tests/factories/documentComment.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { CheckDocumentAccessUseCase } from '../check-document-access.useCase';

describe('DeleteCommentUseCase', () => {
  let module: TestingModule;
  let deleteCommentUseCase: DeleteCommentUseCase;
  let checkDocumentAccessUseCase: CheckDocumentAccessUseCase;
  let sequelize: Sequelize;
  let commentModel: typeof DocumentComment;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [DeleteCommentUseCase, CheckDocumentAccessUseCase],
    }).compile();

    deleteCommentUseCase =
      module.get<DeleteCommentUseCase>(DeleteCommentUseCase);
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
    it('should permanently delete comment without replies', async () => {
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

      const comment = await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member.id,
          content: 'Comment to delete',
        },
      });

      // Mock CheckDocumentAccessUseCase
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        organizationId: organization.id,
        commentId: comment.id,
        userId: user.id,
      };

      await deleteCommentUseCase.execute(params);

      // Verify comment was permanently deleted
      const deletedComment = await commentModel.findByPk(comment.id);
      expect(deletedComment).toBeNull();
    });

    it('should soft delete comment with replies', async () => {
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

      // Create a reply
      await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member.id,
          content: 'Reply',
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
        commentId: parentComment.id,
        userId: user.id,
      };

      await deleteCommentUseCase.execute(params);

      // Verify comment was soft deleted (content changed)
      const deletedComment = await commentModel.findByPk(parentComment.id);
      expect(deletedComment).toBeDefined();
      expect(deletedComment?.content).toBe('[Comentário deletado]');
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

      const comment = await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member.id,
          content: 'Comment to delete',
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
          commentId: comment.id,
          userId: user.id,
        };

        await deleteCommentUseCase.execute(params, transaction);

        // Verify within transaction
        const deletedComment = await commentModel.findByPk(comment.id, {
          transaction,
        });
        expect(deletedComment).toBeNull();

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when comment not found', async () => {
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
        commentId: randomUUID(),
        userId: user.id,
      };

      await expect(deleteCommentUseCase.execute(params)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw error when user is not the author', async () => {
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

      const _member2 = await createOrganizationMember({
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

      const comment = await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member1.id,
          content: 'Comment to delete',
        },
      });

      // Mock CheckDocumentAccessUseCase
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        organizationId: organization.id,
        commentId: comment.id,
        userId: user2.id, // Different author
      };

      await expect(deleteCommentUseCase.execute(params)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle deleting reply comment', async () => {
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

      const replyComment = await createDocumentComment({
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
        commentId: replyComment.id,
        userId: user.id,
      };

      await deleteCommentUseCase.execute(params);

      // Reply should be permanently deleted
      const deletedReply = await commentModel.findByPk(replyComment.id);
      expect(deletedReply).toBeNull();

      // Parent should still exist
      const parentStillExists = await commentModel.findByPk(parentComment.id);
      expect(parentStillExists).toBeDefined();
    });

    it('should handle deleting resolved comment', async () => {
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

      const comment = await createDocumentComment({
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
        commentId: comment.id,
        userId: user.id,
      };

      await deleteCommentUseCase.execute(params);

      // Should be permanently deleted
      const deletedComment = await commentModel.findByPk(comment.id);
      expect(deletedComment).toBeNull();
    });

    it('should handle deleting comment with mentions', async () => {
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

      const comment = await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member1.id,
          content: `Comment with mention @[User 2](${member2.id})`,
          mentions: [member2.id],
        },
      });

      // Mock CheckDocumentAccessUseCase
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        organizationId: organization.id,
        commentId: comment.id,
        userId: user1.id,
      };

      await deleteCommentUseCase.execute(params);

      // Should be permanently deleted
      const deletedComment = await commentModel.findByPk(comment.id);
      expect(deletedComment).toBeNull();
    });
  });
});
