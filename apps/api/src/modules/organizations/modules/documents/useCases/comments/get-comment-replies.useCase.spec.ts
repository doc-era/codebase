import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { GetCommentRepliesUseCase } from './get-comment-replies.useCase';
import { Sequelize } from 'sequelize-typescript';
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

describe('GetCommentRepliesUseCase', () => {
  let module: TestingModule;
  let getCommentRepliesUseCase: GetCommentRepliesUseCase;
  let checkDocumentAccessUseCase: CheckDocumentAccessUseCase;
  let sequelize: Sequelize;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    getCommentRepliesUseCase = module.get<GetCommentRepliesUseCase>(
      GetCommentRepliesUseCase,
    );
    checkDocumentAccessUseCase = module.get<CheckDocumentAccessUseCase>(
      CheckDocumentAccessUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should get all replies for a comment', async () => {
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
          content: 'Reply 1',
          parentCommentId: parentComment.id,
        },
      });

      await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member.id,
          content: 'Reply 2',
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

      const result = await getCommentRepliesUseCase.execute(params);

      expect(result.replies).toHaveLength(2);
      expect(result.replies[0].content).toBe('Reply 1');
      expect(result.replies[1].content).toBe('Reply 2');
      expect(result.replies[0].parentCommentId).toBe(parentComment.id);
      expect(result.replies[1].parentCommentId).toBe(parentComment.id);
    });

    it('should return empty array when no replies', async () => {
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
          content: 'Parent comment without replies',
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

      const result = await getCommentRepliesUseCase.execute(params);

      expect(result.replies).toHaveLength(0);
    });

    it('should include author information in replies', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'John',
          lastName: 'Doe',
        },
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
          content: 'Reply with author info',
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

      const result = await getCommentRepliesUseCase.execute(params);

      expect(result.replies).toHaveLength(1);
      expect(result.replies[0].author).toBeDefined();
      expect(result.replies[0].author.name).toBe('John Doe');
    });

    it('should order replies by creation date', async () => {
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

      // Create replies with slight delay to ensure different timestamps
      const _reply1 = await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member.id,
          content: 'First reply',
          parentCommentId: parentComment.id,
        },
      });

      await new Promise((resolve) => setTimeout(resolve, 10));

      const _reply2 = await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member.id,
          content: 'Second reply',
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

      const result = await getCommentRepliesUseCase.execute(params);

      expect(result.replies).toHaveLength(2);
      // Should be ordered by creation date (oldest first)
      expect(result.replies[0].content).toBe('First reply');
      expect(result.replies[1].content).toBe('Second reply');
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
          content: 'Reply',
          parentCommentId: parentComment.id,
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
          commentId: parentComment.id,
          userId: user.id,
        };

        const result = await getCommentRepliesUseCase.execute(
          params,
          transaction,
        );

        expect(result.replies).toHaveLength(1);

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when parent comment not found', async () => {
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
        organizationId: organization.id,
        commentId: randomUUID(),
        userId: user.id,
      };

      await expect(getCommentRepliesUseCase.execute(params)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw error when user has no access to document', async () => {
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

      // Mock CheckDocumentAccessUseCase to return no access
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: false,
        reason: 'No access',
      });

      const params = {
        organizationId: organization.id,
        commentId: parentComment.id,
        userId: user.id,
      };

      await expect(getCommentRepliesUseCase.execute(params)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle resolved and unresolved replies', async () => {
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
          content: 'Unresolved reply',
          parentCommentId: parentComment.id,
          isResolved: false,
        },
      });

      await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member.id,
          content: 'Resolved reply',
          parentCommentId: parentComment.id,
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
        commentId: parentComment.id,
        userId: user.id,
      };

      const result = await getCommentRepliesUseCase.execute(params);

      expect(result.replies).toHaveLength(2);
      const unresolvedReply = result.replies.find(
        (r) => r.content === 'Unresolved reply',
      );
      const resolvedReply = result.replies.find(
        (r) => r.content === 'Resolved reply',
      );

      expect(unresolvedReply?.isResolved).toBe(false);
      expect(resolvedReply?.isResolved).toBe(true);
    });

    it('should handle replies with mentions', async () => {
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

      const parentComment = await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member1.id,
          content: 'Parent comment',
        },
      });

      await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member1.id,
          content: `Reply with mention @[User 2](${member2.id})`,
          parentCommentId: parentComment.id,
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
        commentId: parentComment.id,
        userId: user1.id,
      };

      const result = await getCommentRepliesUseCase.execute(params);

      expect(result.replies).toHaveLength(1);
      expect(result.replies[0].mentions).toContain(member2.id);
    });

    it('should handle large number of replies', async () => {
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

      // Create 10 replies
      for (let i = 1; i <= 10; i++) {
        await createDocumentComment({
          data: {
            documentId: document.id,
            authorMemberId: member.id,
            content: `Reply ${i}`,
            parentCommentId: parentComment.id,
          },
        });
      }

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

      const result = await getCommentRepliesUseCase.execute(params);

      expect(result.replies).toHaveLength(10);
    });
  });
});
