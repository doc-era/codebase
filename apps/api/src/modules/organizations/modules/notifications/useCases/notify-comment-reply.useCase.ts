import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Notification from '../../../../../database/models/notification.model';
import DocumentComment from '../../../../../database/models/document-comment.model';
import { NotificationType } from '../../../../../database/enums/notification-type.enum';
import { NotificationSeverity } from '../../../../../database/enums/notification-severity.enum';

type Params = {
  organizationId: string;
  documentId: string;
  commentId: string;
  parentCommentId: string;
  authorMemberId: string;
  authorName: string;
  documentName: string;
};

type Response = {
  notificationCreated: boolean;
};

@Injectable()
export class NotifyCommentReplyUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Notification)
    private readonly notificationModel: typeof Notification,
    @InjectModel(DocumentComment)
    private readonly documentCommentModel: typeof DocumentComment,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
    private readonly i18n: I18nService,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const {
      organizationId,
      documentId,
      commentId,
      parentCommentId,
      authorMemberId,
      authorName,
      documentName,
    } = params;

    // Get parent comment to find its author
    const parentComment = await this.documentCommentModel.findByPk(
      parentCommentId,
      { transaction },
    );

    if (!parentComment) {
      return { notificationCreated: false };
    }

    // Don't notify if replying to own comment
    if (parentComment.authorMemberId === authorMemberId) {
      return { notificationCreated: false };
    }

    // The recipient's language decides the stored text; key and params let
    // clients re-render it in the viewer's current language.
    const recipient = await this.memberModel.findOne({
      where: { id: parentComment.authorMemberId, organizationId },
      attributes: ['id', 'userId'],
      transaction,
    });
    if (!recipient) {
      return { notificationCreated: false };
    }
    const locale = await this.i18n.localeForUser(recipient.userId, transaction);
    const messageParams = { authorName, documentName };

    // Create notification for parent comment author
    await this.notificationModel.bulkCreate(
      [
        {
          organizationId,
          type: NotificationType.COMMENT_REPLY,
          severity: NotificationSeverity.INFO,
          title: this.i18n.t(
            locale,
            'notifications.commentReply.title',
            messageParams,
          ),
          description: this.i18n.t(
            locale,
            'notifications.commentReply.description',
            messageParams,
          ),
          messageKey: 'notifications.commentReply',
          messageParams,
          metadata: {
            documentId,
            commentId,
            parentCommentId,
            authorName,
          },
          targetMemberId: parentComment.authorMemberId,
          dedupKey: `comment_reply:${commentId}`,
          shouldSendEmail: true,
          isSystem: false,
          priority: 1,
        },
      ],
      // ON CONFLICT DO NOTHING: a redelivered comment.created adds nothing
      { transaction, ignoreDuplicates: true },
    );

    return {
      notificationCreated: true,
    };
  }
}
