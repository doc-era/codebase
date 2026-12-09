import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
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

    // Create notification for parent comment author
    await this.notificationModel.bulkCreate(
      [
        {
          organizationId,
          type: NotificationType.COMMENT_REPLY,
          severity: NotificationSeverity.INFO,
          title: 'Nova resposta ao seu comentário',
          description: `${authorName} respondeu ao seu comentário no documento "${documentName}"`,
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
