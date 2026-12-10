import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Notification from '../../../../../database/models/notification.model';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import { NotificationType } from '../../../../../database/enums/notification-type.enum';
import { NotificationSeverity } from '../../../../../database/enums/notification-severity.enum';

type Params = {
  organizationId: string;
  documentId: string;
  commentId: string;
  mentionedMemberIds: string[];
  authorName: string;
  documentName: string;
};

type Response = {
  notificationsCreated: number;
};

@Injectable()
export class NotifyCommentMentionUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Notification)
    private readonly notificationModel: typeof Notification,
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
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
      mentionedMemberIds,
      authorName,
      documentName,
    } = params;

    if (!mentionedMemberIds || mentionedMemberIds.length === 0) {
      return { notificationsCreated: 0 };
    }

    // Validate that all mentioned members exist and belong to the organization
    const validMembers = await this.organizationMemberModel.findAll({
      where: {
        id: mentionedMemberIds,
        organizationId,
      },
      transaction,
    });

    // Each recipient gets the text in their own language, plus the key and
    // params so clients can re-render it in the viewer's current language.
    const messageParams = { authorName, documentName };
    const notificationsToCreate = await Promise.all(
      validMembers.map(async (member) => {
        const locale = await this.i18n.localeForUser(
          member.userId,
          transaction,
        );
        return {
          organizationId,
          type: NotificationType.COMMENT_MENTION,
          severity: NotificationSeverity.INFO,
          title: this.i18n.t(
            locale,
            'notifications.commentMention.title',
            messageParams,
          ),
          description: this.i18n.t(
            locale,
            'notifications.commentMention.description',
            messageParams,
          ),
          messageKey: 'notifications.commentMention',
          messageParams,
          metadata: {
            documentId,
            commentId,
            authorName,
          },
          targetMemberId: member.id,
          dedupKey: `comment_mention:${commentId}:${member.id}`,
          shouldSendEmail: true,
          isSystem: false,
          priority: 1,
        };
      }),
    );

    // ON CONFLICT DO NOTHING: a redelivered comment.created adds nothing
    await this.notificationModel.bulkCreate(notificationsToCreate, {
      transaction,
      ignoreDuplicates: true,
    });

    // Requested, including any that already existed from a first delivery
    return {
      notificationsCreated: notificationsToCreate.length,
    };
  }
}
