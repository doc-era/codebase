import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import DocumentComment from '../../../../../../database/models/document-comment.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import User from '../../../../../../database/models/user.model';
import { CheckDocumentAccessUseCase } from '../check-document-access.useCase';

type Params = {
  organizationId: string;
  commentId: string;
  userId: string;
};

type ReplyResponse = {
  id: string;
  documentId: string;
  documentVersionId: string | null;
  parentCommentId: string | null;
  content: string;
  isResolved: boolean;
  resolvedAt: string | null;
  mentions: string[];
  annotation: any | null;
  author: {
    id: string;
    name: string;
    email: string;
  };
  resolvedBy: {
    id: string;
    name: string;
  } | null;
  createdAt: string;
  updatedAt: string;
};

type Response = {
  replies: ReplyResponse[];
};

@Injectable()
export class GetCommentRepliesUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(DocumentComment)
    private readonly documentCommentModel: typeof DocumentComment,
    private readonly checkDocumentAccessUseCase: CheckDocumentAccessUseCase,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { organizationId, commentId, userId } = params;

    // Find parent comment
    const parentComment = await this.documentCommentModel.findByPk(commentId, {
      transaction,
    });

    if (!parentComment) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.comments.notFound');
    }

    // Validate document access
    const accessCheck = await this.checkDocumentAccessUseCase.execute(
      {
        documentId: parentComment.documentId,
        organizationId,
        userId,
      },
      transaction,
    );

    if (!accessCheck.hasAccess) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'errors.comments.noDocumentAccess',
      );
    }

    // Get replies
    const replies = await this.documentCommentModel.findAll({
      where: {
        parentCommentId: commentId,
      },
      include: [
        {
          model: OrganizationMember,
          as: 'author',
          attributes: ['id'],
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'firstName', 'lastName', 'email'],
            },
          ],
        },
        {
          model: OrganizationMember,
          as: 'resolvedBy',
          attributes: ['id'],
          required: false,
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'firstName', 'lastName'],
            },
          ],
        },
      ],
      order: [['createdAt', 'ASC']], // Oldest first for replies
      transaction,
    });

    // Format response
    const formattedReplies: ReplyResponse[] = replies.map((reply) => ({
      id: reply.id,
      documentId: reply.documentId,
      documentVersionId: reply.documentVersionId,
      parentCommentId: reply.parentCommentId,
      content: reply.content,
      isResolved: reply.isResolved,
      resolvedAt: reply.resolvedAt ? reply.resolvedAt.toISOString() : null,
      mentions: reply.mentions,
      annotation: reply.annotation,
      author: {
        id: reply.author.id,
        name: `${reply.author.user.firstName} ${reply.author.user.lastName}`,
        email: reply.author.user.email,
      },
      resolvedBy: reply.resolvedBy
        ? {
            id: reply.resolvedBy.id,
            name: `${reply.resolvedBy.user.firstName} ${reply.resolvedBy.user.lastName}`,
          }
        : null,
      createdAt: reply.createdAt.toISOString(),
      updatedAt: reply.updatedAt.toISOString(),
    }));

    return {
      replies: formattedReplies,
    };
  }
}
