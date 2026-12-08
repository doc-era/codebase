import { Nack } from '@golevelup/nestjs-rabbitmq';
import { DoceraSubscribe } from '../../../../events/docera-subscribe.decorator';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { DOCUMENT_EXCHANGE } from '../../../../events/exchanges';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { CommentCreatedPublisherParams } from '../../documents/events/commentCreated.publisher';
import { NotifyCommentMentionUseCase } from '../useCases/notify-comment-mention.useCase';
import { NotifyCommentReplyUseCase } from '../useCases/notify-comment-reply.useCase';
import { Injectable } from '@nestjs/common';

type Response = Nack | undefined | void;

@Injectable()
export class CommentCreatedListener
  implements IUseCase<CommentCreatedPublisherParams, Response>
{
  constructor(
    private readonly sequelize: Sequelize,
    private readonly notifyCommentMentionUseCase: NotifyCommentMentionUseCase,
    private readonly notifyCommentReplyUseCase: NotifyCommentReplyUseCase,
  ) {}

  @DoceraSubscribe({
    exchange: DOCUMENT_EXCHANGE,
    routingKey: 'comment.created',
    queue: 'comment.created',
  })
  public async execute(
    params: CommentCreatedPublisherParams,
  ): Promise<Response> {
    return this.sequelize.transaction(async (transaction) => {
      return this.handleCommentCreated(params, transaction);
    });
  }

  private async handleCommentCreated(
    params: CommentCreatedPublisherParams,
    transaction: Transaction,
  ): Promise<Response> {
    // Notify mentioned members
    if (params.mentions && params.mentions.length > 0) {
      await this.notifyCommentMentionUseCase.execute(
        {
          organizationId: params.organizationId,
          documentId: params.documentId,
          commentId: params.commentId,
          mentionedMemberIds: params.mentions,
          authorName: params.authorName,
          documentName: params.documentName,
        },
        transaction,
      );
    }

    // Notify parent comment author if this is a reply
    if (params.parentCommentId) {
      await this.notifyCommentReplyUseCase.execute(
        {
          organizationId: params.organizationId,
          documentId: params.documentId,
          commentId: params.commentId,
          parentCommentId: params.parentCommentId,
          authorMemberId: params.authorMemberId,
          authorName: params.authorName,
          documentName: params.documentName,
        },
        transaction,
      );
    }
  }
}
