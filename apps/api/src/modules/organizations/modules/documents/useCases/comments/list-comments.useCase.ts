import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction, WhereOptions } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import DocumentComment from '../../../../../../database/models/document-comment.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import User from '../../../../../../database/models/user.model';
import { CheckDocumentAccessUseCase } from '../check-document-access.useCase';

type Params = {
  organizationId: string;
  documentId: string;
  documentVersionId?: string;
  isResolved?: boolean;
  userId: string;
  page?: number;
  limit?: number;
  sortBy?: 'createdAt';
  sortOrder?: 'ASC' | 'DESC';
};

type CommentResponse = {
  id: string;
  documentId: string;
  documentVersionId: string | null;
  parentCommentId: string | null;
  content: string;
  isResolved: boolean;
  resolvedAt: string | null;
  mentions: string[];
  annotation: any | null;
  commentNumber: number | null;
  author: {
    id: string;
    name: string;
    email: string;
  };
  resolvedBy: {
    id: string;
    name: string;
  } | null;
  repliesCount: number;
  createdAt: string;
  updatedAt: string;
};

type Response = {
  comments: CommentResponse[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

@Injectable()
export class ListCommentsUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(DocumentComment)
    private readonly documentCommentModel: typeof DocumentComment,
    private readonly checkDocumentAccessUseCase: CheckDocumentAccessUseCase,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const {
      organizationId,
      documentId,
      documentVersionId,
      isResolved,
      userId,
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'DESC',
    } = params;

    // Validate document access
    const accessCheck = await this.checkDocumentAccessUseCase.execute(
      {
        documentId,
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

    // Build where clause
    const whereClause: WhereOptions<any> = {
      documentId,
      parentCommentId: null, // Only root comments, not replies
    };

    if (documentVersionId !== undefined) {
      whereClause.documentVersionId = documentVersionId;
    }

    if (isResolved !== undefined) {
      whereClause.isResolved = isResolved;
    }

    // Calculate offset
    const offset = (page - 1) * limit;

    // Get comments with count
    const { rows: comments, count: total } =
      await this.documentCommentModel.findAndCountAll({
        where: whereClause,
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
          {
            model: DocumentComment,
            as: 'replies',
            attributes: ['id'],
          },
        ],
        order: [[sortBy, sortOrder]],
        limit,
        offset,
        transaction,
      });

    // Format response
    const formattedComments: CommentResponse[] = comments.map((comment) => ({
      id: comment.id,
      documentId: comment.documentId,
      documentVersionId: comment.documentVersionId,
      parentCommentId: comment.parentCommentId,
      content: comment.content,
      isResolved: comment.isResolved,
      resolvedAt: comment.resolvedAt ? comment.resolvedAt.toISOString() : null,
      mentions: comment.mentions,
      annotation: comment.annotation,
      commentNumber: comment.commentNumber,
      author: {
        id: comment.author.id,
        name: `${comment.author.user.firstName} ${comment.author.user.lastName}`,
        email: comment.author.user.email,
      },
      resolvedBy: comment.resolvedBy
        ? {
            id: comment.resolvedBy.id,
            name: `${comment.resolvedBy.user.firstName} ${comment.resolvedBy.user.lastName}`,
          }
        : null,
      repliesCount: comment.replies ? comment.replies.length : 0,
      createdAt: comment.createdAt.toISOString(),
      updatedAt: comment.updatedAt.toISOString(),
    }));

    const totalPages = Math.ceil(total / limit);

    return {
      comments: formattedComments,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  }
}
