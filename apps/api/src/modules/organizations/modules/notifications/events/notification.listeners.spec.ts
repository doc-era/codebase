import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { createCustomer } from '../../../../../../tests/factories/customer.factory';
import { createCustomerAccount } from '../../../../../../tests/factories/customerAccount.factory';
import { createDocumentComment } from '../../../../../../tests/factories/documentComment.factory';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import User from '../../../../../database/models/user.model';
import Notification from '../../../../../database/models/notification.model';
import { NotificationType } from '../../../../../database/enums/notification-type.enum';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import { SendDocumentNotificationsUseCase } from '../../documents/useCases/send-document-notifications.useCase';
import { GetMembersWithDocumentAccessUseCase } from '../../documents/useCases/get-members-with-document-access.useCase';
import { CheckDocumentAccessUseCase } from '../../documents/useCases/check-document-access.useCase';
import { NotifyDocumentUploadedUseCase } from '../useCases/notify-document-uploaded.useCase';
import { CreateNotificationUseCase } from '../useCases/create-notification.useCase';
import { NotifyCommentMentionUseCase } from '../useCases/notify-comment-mention.useCase';
import { NotifyCommentReplyUseCase } from '../useCases/notify-comment-reply.useCase';
import { DocumentCreatedListener } from './documentCreated.listener';
import { CommentCreatedListener } from './commentCreated.listener';

describe('Notification listeners', () => {
  let module: TestingModule;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        DocumentCreatedListener,
        CommentCreatedListener,
        SendDocumentNotificationsUseCase,
        GetMembersWithDocumentAccessUseCase,
        CheckDocumentAccessUseCase,
        NotifyDocumentUploadedUseCase,
        CreateNotificationUseCase,
        NotifyCommentMentionUseCase,
        NotifyCommentReplyUseCase,
      ],
    }).compile();
  });

  afterAll(async () => {
    await module.close();
  });

  const createOrgWithMembers = async (count: number) => {
    const organization = await createOrganization({
      data: { name: generateUniqueOrgName() },
    });
    const members: { userId: string; member: OrganizationMember }[] = [];
    for (let i = 0; i < count; i++) {
      const user = await createUser({ data: {} });
      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
        },
      });
      members.push({ userId: user.id, member });
    }
    return { organization, members };
  };

  const notificationsFor = (organizationId: string, type: NotificationType) =>
    Notification.findAll({
      where: { organizationId, type },
      order: [['createdAt', 'ASC']],
    });

  describe('document.created → DocumentCreatedListener', () => {
    it('notifies every member with access except the uploader', async () => {
      const { organization, members } = await createOrgWithMembers(3);
      const [uploader, a, b] = members;
      const document = await createDocument({
        data: {
          organizationId: organization.id,
          createdByUserId: uploader.userId,
          name: 'Relatório anual',
        },
      });

      await module.get(DocumentCreatedListener).execute({
        documentId: document.id,
        organizationId: organization.id,
        createdByUserId: uploader.userId,
      });

      const notifications = await notificationsFor(
        organization.id,
        NotificationType.DOCUMENT_UPLOADED,
      );
      expect(notifications.map((n) => n.targetMemberId).sort()).toEqual(
        [a.member.id, b.member.id].sort(),
      );
      expect(notifications[0].description).toContain('Relatório anual');
    });

    it('still notifies when the uploader left the organization before the message was consumed', async () => {
      const { organization, members } = await createOrgWithMembers(2);
      const [uploader, colleague] = members;
      const document = await createDocument({
        data: {
          organizationId: organization.id,
          createdByUserId: uploader.userId,
        },
      });
      await uploader.member.destroy();

      // Before: TypeError on createdByMember.id → retried, then dead-lettered
      await expect(
        module.get(DocumentCreatedListener).execute({
          documentId: document.id,
          organizationId: organization.id,
          createdByUserId: uploader.userId,
        }),
      ).resolves.toBeUndefined();

      const notifications = await notificationsFor(
        organization.id,
        NotificationType.DOCUMENT_UPLOADED,
      );
      expect(notifications.map((n) => n.targetMemberId)).toEqual([
        colleague.member.id,
      ]);
    });
  });

  describe('document.created for a document a client sent through the portal', () => {
    it('acks without notifying (the request flow notifies instead)', async () => {
      const { organization, members } = await createOrgWithMembers(2);
      const customer = await createCustomer({
        data: {
          organizationId: organization.id,
          createdByMemberId: members[0].member.id,
        },
      });
      const account = await createCustomerAccount({
        organizationId: organization.id,
        customerId: customer.id,
      });
      const document = await createDocument({
        data: {
          organizationId: organization.id,
          createdByCustomerAccountId: account.id,
        },
      });

      await expect(
        module.get(DocumentCreatedListener).execute({
          documentId: document.id,
          organizationId: organization.id,
          createdByUserId: null,
        }),
      ).resolves.toBeUndefined();

      const notifications = await notificationsFor(
        organization.id,
        NotificationType.DOCUMENT_UPLOADED,
      );
      expect(notifications.map((n) => n.targetMemberId)).toEqual([]);
    });
  });

  describe('document.created for a document that is gone', () => {
    it('acks without notifying when the document was trashed or deleted before consumption', async () => {
      const { organization, members } = await createOrgWithMembers(2);
      const [uploader] = members;
      const trashed = await createDocument({
        data: {
          organizationId: organization.id,
          createdByUserId: uploader.userId,
          deletedAt: new Date(),
        },
      });
      const listener = module.get(DocumentCreatedListener);

      // Before: NotFoundException → retried, then dead-lettered
      for (const documentId of [trashed.id, randomUUID()]) {
        await expect(
          listener.execute({
            documentId,
            organizationId: organization.id,
            createdByUserId: uploader.userId,
          }),
        ).resolves.toBeUndefined();
      }

      expect(
        await notificationsFor(
          organization.id,
          NotificationType.DOCUMENT_UPLOADED,
        ),
      ).toEqual([]);
    });
  });

  describe('comment.created → CommentCreatedListener', () => {
    it('stores mention and reply notifications in the recipient language with their keys', async () => {
      const { organization, members } = await createOrgWithMembers(2);
      const [author, recipient] = members;
      await User.update(
        { language: 'en' },
        { where: { id: recipient.userId } },
      );
      const document = await createDocument({
        data: {
          organizationId: organization.id,
          createdByUserId: author.userId,
        },
      });
      const parent = await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: recipient.member.id,
        },
      });
      const reply = await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: author.member.id,
          parentCommentId: parent.id,
        },
      });

      await module.get(CommentCreatedListener).execute({
        organizationId: organization.id,
        documentId: document.id,
        documentName: 'Contract',
        commentId: reply.id,
        authorMemberId: author.member.id,
        authorName: 'Ana',
        parentCommentId: parent.id,
        mentions: [recipient.member.id],
      });

      const [mention] = await notificationsFor(
        organization.id,
        NotificationType.COMMENT_MENTION,
      );
      expect(mention.title).toBe('You were mentioned in a comment');
      expect(mention.description).toBe(
        'Ana mentioned you in a comment on the document "Contract"',
      );
      expect(mention.messageKey).toBe('notifications.commentMention');
      expect(mention.messageParams).toEqual({
        authorName: 'Ana',
        documentName: 'Contract',
      });
      const [replyN] = await notificationsFor(
        organization.id,
        NotificationType.COMMENT_REPLY,
      );
      expect(replyN.title).toBe('New reply to your comment');
      expect(replyN.messageKey).toBe('notifications.commentReply');
    });

    it('notifies mentioned members of the same organization only', async () => {
      const { organization, members } = await createOrgWithMembers(2);
      const [author, mentioned] = members;
      const outsider = (await createOrgWithMembers(1)).members[0];
      const document = await createDocument({
        data: {
          organizationId: organization.id,
          createdByUserId: author.userId,
        },
      });
      const comment = await createDocumentComment({
        data: { documentId: document.id, authorMemberId: author.member.id },
      });

      await module.get(CommentCreatedListener).execute({
        organizationId: organization.id,
        documentId: document.id,
        documentName: document.name,
        commentId: comment.id,
        authorMemberId: author.member.id,
        authorName: 'Autora',
        mentions: [mentioned.member.id, outsider.member.id],
      });

      const notifications = await notificationsFor(
        organization.id,
        NotificationType.COMMENT_MENTION,
      );
      expect(notifications.map((n) => n.targetMemberId)).toEqual([
        mentioned.member.id,
      ]);
      expect(
        await Notification.count({
          where: { targetMemberId: outsider.member.id },
        }),
      ).toBe(0);
    });

    it('notifies the parent comment author on a reply, but not someone replying to themselves', async () => {
      const { organization, members } = await createOrgWithMembers(2);
      const [parentAuthor, replier] = members;
      const document = await createDocument({
        data: {
          organizationId: organization.id,
          createdByUserId: parentAuthor.userId,
        },
      });
      const parent = await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: parentAuthor.member.id,
        },
      });
      const base = {
        organizationId: organization.id,
        documentId: document.id,
        documentName: document.name,
        parentCommentId: parent.id,
        mentions: [],
      };

      await module.get(CommentCreatedListener).execute({
        ...base,
        commentId: (
          await createDocumentComment({
            data: {
              documentId: document.id,
              authorMemberId: parentAuthor.member.id,
              parentCommentId: parent.id,
            },
          })
        ).id,
        authorMemberId: parentAuthor.member.id,
        authorName: 'Própria autora',
      });
      await module.get(CommentCreatedListener).execute({
        ...base,
        commentId: (
          await createDocumentComment({
            data: {
              documentId: document.id,
              authorMemberId: replier.member.id,
              parentCommentId: parent.id,
            },
          })
        ).id,
        authorMemberId: replier.member.id,
        authorName: 'Outra pessoa',
      });

      const notifications = await notificationsFor(
        organization.id,
        NotificationType.COMMENT_REPLY,
      );
      expect(notifications).toHaveLength(1);
      expect(notifications[0].targetMemberId).toBe(parentAuthor.member.id);
      expect(notifications[0].description).toContain('Outra pessoa');
    });
  });

  describe('redelivery (the outbox delivers at least once)', () => {
    it('document.created twice notifies each member once', async () => {
      const { organization, members } = await createOrgWithMembers(3);
      const [uploader, a, b] = members;
      const document = await createDocument({
        data: {
          organizationId: organization.id,
          createdByUserId: uploader.userId,
        },
      });
      const event = {
        documentId: document.id,
        organizationId: organization.id,
        createdByUserId: uploader.userId,
      };

      await module.get(DocumentCreatedListener).execute(event);
      await module.get(DocumentCreatedListener).execute(event);

      const notifications = await notificationsFor(
        organization.id,
        NotificationType.DOCUMENT_UPLOADED,
      );
      expect(notifications.map((n) => n.targetMemberId).sort()).toEqual(
        [a.member.id, b.member.id].sort(),
      );
    });

    it('comment.created twice (or two consumers at once) creates the mention and reply notifications once', async () => {
      const { organization, members } = await createOrgWithMembers(3);
      const [parentAuthor, replier, mentioned] = members;
      const document = await createDocument({
        data: {
          organizationId: organization.id,
          createdByUserId: parentAuthor.userId,
        },
      });
      const parent = await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: parentAuthor.member.id,
        },
      });
      const reply = await createDocumentComment({
        data: {
          documentId: document.id,
          authorMemberId: replier.member.id,
          parentCommentId: parent.id,
        },
      });
      const event = {
        organizationId: organization.id,
        documentId: document.id,
        documentName: document.name,
        commentId: reply.id,
        parentCommentId: parent.id,
        authorMemberId: replier.member.id,
        authorName: 'Outra pessoa',
        mentions: [mentioned.member.id],
      };
      const listener = module.get(CommentCreatedListener);

      await listener.execute(event);
      await Promise.all([listener.execute(event), listener.execute(event)]);

      const mentions = await notificationsFor(
        organization.id,
        NotificationType.COMMENT_MENTION,
      );
      const replies = await notificationsFor(
        organization.id,
        NotificationType.COMMENT_REPLY,
      );
      expect(mentions.map((n) => n.targetMemberId)).toEqual([
        mentioned.member.id,
      ]);
      expect(replies.map((n) => n.targetMemberId)).toEqual([
        parentAuthor.member.id,
      ]);
      // Both email-sending notifications exist once, so the email goes once
      expect([...mentions, ...replies].every((n) => n.shouldSendEmail)).toBe(
        true,
      );
    });
  });
});
