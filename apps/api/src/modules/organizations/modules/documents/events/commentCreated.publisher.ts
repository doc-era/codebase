import { Transaction } from 'sequelize';
import { DOCUMENT_EXCHANGE } from '../../../../events/exchanges';
import { PublishEventMessageUseCase } from '../../../../events/useCases/publish.useCase';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { Injectable } from '@nestjs/common';

export type CommentCreatedPublisherParams = {
  organizationId: string;
  documentId: string;
  documentName: string;
  commentId: string;
  parentCommentId?: string;
  authorMemberId: string;
  authorName: string;
  mentions: string[];
};

type Response = void;

@Injectable()
export class CommentCreatedPublisher
  implements IUseCase<CommentCreatedPublisherParams, Response>
{
  constructor(
    private readonly publishEventMessageUseCase: PublishEventMessageUseCase<CommentCreatedPublisherParams>,
  ) {}

  public async execute(
    params: CommentCreatedPublisherParams,
    transaction?: Transaction,
  ): Promise<void> {
    await this.publishEventMessageUseCase.execute(
      {
        exchange: DOCUMENT_EXCHANGE,
        routingKey: 'comment.created',
        message: params,
      },
      transaction,
    );
  }
}
