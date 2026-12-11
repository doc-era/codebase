import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { UpdateCommentUseCase } from './update-comment.useCase';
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

describe('UpdateCommentUseCase', () => {
  let module: TestingModule;
  let updateCommentUseCase: UpdateCommentUseCase;
  let sequelize: Sequelize;
  let commentModel: typeof DocumentComment;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [UpdateCommentUseCase],
    }).compile();

    updateCommentUseCase =
      module.get<UpdateCommentUseCase>(UpdateCommentUseCase);

    sequelize = module.get<Sequelize>(Sequelize);
    commentModel = sequelize.models.DocumentComment as typeof DocumentComment;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should update comment content', async () => {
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
          content: 'Original content',
        },
      });

      const params = {
        organizationId: organization.id,
        commentId: comment.id,
        userId: user.id,
        content: 'Updated content',
      };

      const result = await updateCommentUseCase.execute(params);

      expect(result.content).toBe('Updated content');

      // Verify in database
      const updatedComment = await commentModel.findByPk(comment.id);
      expect(updatedComment?.content).toBe('Updated content');
    });

    it('should use the memberId passed by the controller without looking it up', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      const document = await createDocument({
        data: { organizationId: organization.id, createdByUserId: user.id },
      });
      const comment = await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: member.id,
          content: 'Original content',
        },
      });
      const memberModel = sequelize.models.OrganizationMember;
      const findOne = jest.spyOn(memberModel, 'findOne');

      const result = await updateCommentUseCase.execute({
        organizationId: organization.id,
        commentId: comment.id,
        userId: user.id,
        memberId: member.id,
        content: 'Updated via guard member',
      });

      expect(result.content).toBe('Updated via guard member');
      expect(findOne).not.toHaveBeenCalled();
      findOne.mockRestore();
    });

    it('should update mentions when content changes', async () => {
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
          content: 'Original content',
          mentions: [],
        },
      });

      const params = {
        organizationId: organization.id,
        commentId: comment.id,
        userId: user1.id,
        content: `Updated with mention @[User 2](${member2.id})`,
      };

      const result = await updateCommentUseCase.execute(params);

      expect(result.mentions).toContain(member2.id);

      // Verify in database
      const updatedComment = await commentModel.findByPk(comment.id);
      expect(updatedComment?.mentions).toContain(member2.id);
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
          content: 'Original content',
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          commentId: comment.id,
          userId: user.id,
          content: 'Updated with transaction',
        };

        const result = await updateCommentUseCase.execute(params, transaction);

        expect(result.content).toBe('Updated with transaction');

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
        content: 'Updated content',
      };

      await expect(updateCommentUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.comments.notFound',
      });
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
          content: 'Original content',
        },
      });

      const params = {
        organizationId: organization.id,
        commentId: comment.id,
        userId: user2.id, // Different author
        content: 'Updated content',
      };

      await expect(updateCommentUseCase.execute(params)).rejects.toMatchObject({
        status: 403,
        code: 'errors.comments.onlyAuthorCanEdit',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle updating with same content', async () => {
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
          content: 'Same content',
        },
      });

      const params = {
        organizationId: organization.id,
        commentId: comment.id,
        userId: user.id,
        content: 'Same content',
      };

      const result = await updateCommentUseCase.execute(params);

      expect(result.content).toBe('Same content');
    });

    it('should handle removing all mentions', async () => {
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
          content: `With mention @[User 2](${member2.id})`,
          mentions: [member2.id],
        },
      });

      const params = {
        organizationId: organization.id,
        commentId: comment.id,
        userId: user1.id,
        content: 'Content without mentions',
      };

      const result = await updateCommentUseCase.execute(params);

      expect(result.mentions).toEqual([]);
    });

    it('should handle markdown formatting in updated content', async () => {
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
          content: 'Plain content',
        },
      });

      const params = {
        organizationId: organization.id,
        commentId: comment.id,
        userId: user.id,
        content: '**Bold**, *italic*, and `code`',
      };

      const result = await updateCommentUseCase.execute(params);

      expect(result.content).toBe('**Bold**, *italic*, and `code`');
    });
  });
});
