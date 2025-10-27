import { Module, forwardRef } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import Notification from '../../../../database/models/notification.model';
import OrganizationMember from '../../../../database/models/organization-member.model';
import Organization from '../../../../database/models/organization.model';
import Document from '../../../../database/models/document.model';

// Controllers
import { ListNotificationsController } from './controllers/list-notifications.controller';
import { GetUnreadCountController } from './controllers/get-unread-count.controller';
import { GetNotificationController } from './controllers/get-notification.controller';
import { CreateNotificationController } from './controllers/create-notification.controller';
import { MarkNotificationAsReadController } from './controllers/mark-notification-as-read.controller';
import { MarkNotificationsAsReadController } from './controllers/mark-notifications-as-read.controller';
import { MarkAllAsReadController } from './controllers/mark-all-as-read.controller';

// Use Cases
import { CreateNotificationUseCase } from './useCases/create-notification.useCase';
import { GetNotificationUseCase } from './useCases/get-notification.useCase';
import { ListNotificationsUseCase } from './useCases/list-notifications.useCase';
import { MarkNotificationAsReadUseCase } from './useCases/mark-notification-as-read.useCase';
import { MarkNotificationsAsReadUseCase } from './useCases/mark-notifications-as-read.useCase';
import { MarkAllAsReadUseCase } from './useCases/mark-all-as-read.useCase';
import { GetUnreadCountUseCase } from './useCases/get-unread-count.useCase';
import { GetCurrentMemberUseCase } from './useCases/get-current-member.useCase';
import { NotifyDocumentUploadedUseCase } from './useCases/notify-document-uploaded.useCase';
import { NotifyDatesSuggestedUseCase } from './useCases/notify-dates-suggested.useCase';
import { DatesSuggestedListener } from './events/datesSuggested.listener';
import { DocumentCreatedListener } from './events/documentCreated.listener';
import { CommentCreatedListener } from './events/commentCreated.listener';
import { DocumentsModule } from '../documents/documents.module';
import { NotifyCommentMentionUseCase } from './useCases/notify-comment-mention.useCase';
import { NotifyCommentReplyUseCase } from './useCases/notify-comment-reply.useCase';
import DocumentComment from '../../../../database/models/document-comment.model';

@Module({
  imports: [
    SequelizeModule.forFeature([
      Notification,
      OrganizationMember,
      Organization,
      Document,
      DocumentComment,
    ]),
    forwardRef(() => DocumentsModule),
  ],
  controllers: [
    ListNotificationsController,
    GetUnreadCountController,
    GetNotificationController,
    CreateNotificationController,
    MarkNotificationAsReadController,
    MarkNotificationsAsReadController,
    MarkAllAsReadController,
  ],
  providers: [
    CreateNotificationUseCase,
    GetNotificationUseCase,
    ListNotificationsUseCase,
    MarkNotificationAsReadUseCase,
    MarkNotificationsAsReadUseCase,
    MarkAllAsReadUseCase,
    GetUnreadCountUseCase,
    GetCurrentMemberUseCase,
    NotifyDocumentUploadedUseCase,
    NotifyDatesSuggestedUseCase,
    NotifyCommentMentionUseCase,
    NotifyCommentReplyUseCase,

    DatesSuggestedListener,
    DocumentCreatedListener,
    CommentCreatedListener,
  ],
  exports: [
    CreateNotificationUseCase,
    GetNotificationUseCase,
    ListNotificationsUseCase,
    MarkNotificationAsReadUseCase,
    MarkNotificationsAsReadUseCase,
    MarkAllAsReadUseCase,
    GetUnreadCountUseCase,
    GetCurrentMemberUseCase,
    NotifyDocumentUploadedUseCase,
    NotifyDatesSuggestedUseCase,
    NotifyCommentMentionUseCase,
    NotifyCommentReplyUseCase,
  ],
})
export class NotificationsModule {}
