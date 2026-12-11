import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import DocumentComment from '../../../../../../database/models/document-comment.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import User from '../../../../../../database/models/user.model';
import { Sequelize } from 'sequelize-typescript';

type Params = {
  organizationId: string;
  commentId: string;
  content: string;
  userId: string;
  /** Caller's membership id, already loaded by OrganizationPermissionsGuard; looked up when absent. */
  memberId?: string;
};

type Response = {
  id: string;
  documentId: string;
  documentVersionId: string | null;
  parentCommentId: string | null;
  content: string;
  isResolved: boolean;
  mentions: string[];
  author: {
    id: string;
    name: string;
    email: string;
  };
  createdAt: string;
  updatedAt: string;
};

@Injectable()
export class UpdateCommentUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(DocumentComment)
    private readonly documentCommentModel: typeof DocumentComment,
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
    private readonly sequelize: Sequelize,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const { organizationId, commentId, content, userId } = params;

    // Get organization member
    const member = params.memberId
      ? { id: params.memberId }
      : await this.organizationMemberModel.findOne({
          where: { organizationId, userId },
          transaction,
        });

    if (!member) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.comments.memberNotFound',
      );
    }

    // Find comment
    const comment = await this.documentCommentModel.findByPk(commentId, {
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
      ],
      transaction,
    });

    if (!comment) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.comments.notFound');
    }

    // Validate that user is the author of the comment
    if (comment.authorMemberId !== member.id) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'errors.comments.onlyAuthorCanEdit',
      );
    }

    // Extract mentions from new content
    const mentionRegex = /@\[([^\]]+)\]\(([^)]+)\)/g;
    const mentions: string[] = [];
    let match;

    while ((match = mentionRegex.exec(content)) !== null) {
      const memberId = match[2];
      if (memberId && !mentions.includes(memberId)) {
        mentions.push(memberId);
      }
    }

    // Update comment
    await comment.update(
      {
        content,
        mentions,
      },
      { transaction },
    );

    // Reload to get updated data
    await comment.reload({ transaction });

    return {
      id: comment.id,
      documentId: comment.documentId,
      documentVersionId: comment.documentVersionId,
      parentCommentId: comment.parentCommentId,
      content: comment.content,
      isResolved: comment.isResolved,
      mentions: comment.mentions,
      author: {
        id: comment.author.id,
        name: `${comment.author.user.firstName} ${comment.author.user.lastName}`,
        email: comment.author.user.email,
      },
      createdAt: comment.createdAt.toISOString(),
      updatedAt: comment.updatedAt.toISOString(),
    };
  }
}
