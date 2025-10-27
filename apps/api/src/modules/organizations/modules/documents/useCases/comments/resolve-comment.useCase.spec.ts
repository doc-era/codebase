import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { ResolveCommentUseCase } from './resolve-comment.useCase';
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

describe('ResolveCommentUseCase', () => {
  let module: TestingModule;
  let resolveCommentUseCase: ResolveCommentUseCase;
  let checkDocumentAccessUseCase: CheckDocumentAccessUseCase;
  let sequelize: Sequelize;
  let commentModel: typeof DocumentComment;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    resolveCommentUseCase = module.get<ResolveCommentUseCase>(
      ResolveCommentUseCase,
    );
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
    it('should resolve a comment', async () => {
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
          content: 'Comment to resolve',
          isResolved: false,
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

      const result = await resolveCommentUseCase.execute(params);

      expect(result.isResolved).toBe(true);
      expect(result.resolvedBy?.id).toBe(member.id);
      expect(result.resolvedAt).toBeDefined();

      // Verify in database
      const resolvedComment = await commentModel.findByPk(comment.id);
      expect(resolvedComment?.isResolved).toBe(true);
      expect(resolvedComment?.resolvedByMemberId).toBe(member.id);
      expect(resolvedComment?.resolvedAt).toBeDefined();
    });

    it('should resolve parent comment and all replies', async () => {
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
          isResolved: false,
        },
      });

      const reply1 = await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member.id,
          content: 'Reply 1',
          parentCommentId: parentComment.id,
          isResolved: false,
        },
      });

      const reply2 = await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member.id,
          content: 'Reply 2',
          parentCommentId: parentComment.id,
          isResolved: false,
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

      await resolveCommentUseCase.execute(params);

      // Verify parent is resolved
      const resolvedParent = await commentModel.findByPk(parentComment.id);
      expect(resolvedParent?.isResolved).toBe(true);

      // Verify all replies are resolved
      const resolvedReply1 = await commentModel.findByPk(reply1.id);
      expect(resolvedReply1?.isResolved).toBe(true);

      const resolvedReply2 = await commentModel.findByPk(reply2.id);
      expect(resolvedReply2?.isResolved).toBe(true);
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
          content: 'Comment to resolve',
          isResolved: false,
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

        const result = await resolveCommentUseCase.execute(params, transaction);

        expect(result.isResolved).toBe(true);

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

      await expect(resolveCommentUseCase.execute(params)).rejects.toThrow(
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

      const comment = await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member.id,
          content: 'Comment to resolve',
          isResolved: false,
        },
      });

      // Mock CheckDocumentAccessUseCase to return no access
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: false,
        reason: 'No access',
      });

      const params = {
        organizationId: organization.id,
        commentId: comment.id,
        userId: user.id,
      };

      await expect(resolveCommentUseCase.execute(params)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle resolving already resolved comment', async () => {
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
          content: 'Already resolved',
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

      const result = await resolveCommentUseCase.execute(params);

      expect(result.isResolved).toBe(true);
    });

    it('should handle resolving reply comment (should not affect parent)', async () => {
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
          isResolved: false,
        },
      });

      const replyComment = await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member.id,
          content: 'Reply comment',
          parentCommentId: parentComment.id,
          isResolved: false,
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

      await resolveCommentUseCase.execute(params);

      // Verify reply is resolved
      const resolvedReply = await commentModel.findByPk(replyComment.id);
      expect(resolvedReply?.isResolved).toBe(true);

      // Verify parent is still unresolved
      const unresolvedParent = await commentModel.findByPk(parentComment.id);
      expect(unresolvedParent?.isResolved).toBe(false);
    });
  });
});
