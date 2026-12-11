import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import DocumentComment from '../../../../../../database/models/document-comment.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import User from '../../../../../../database/models/user.model';
import { CheckDocumentAccessUseCase } from '../check-document-access.useCase';
import { Sequelize } from 'sequelize-typescript';

type Params = {
  organizationId: string;
  commentId: string;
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
  resolvedAt: string | null;
  mentions: string[];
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

@Injectable()
export class ResolveCommentUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(DocumentComment)
    private readonly documentCommentModel: typeof DocumentComment,
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
    private readonly checkDocumentAccessUseCase: CheckDocumentAccessUseCase,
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

    const { organizationId, commentId, userId } = params;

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

    // Validate document access
    const accessCheck = await this.checkDocumentAccessUseCase.execute(
      {
        documentId: comment.documentId,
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

    // Resolve comment
    await comment.update(
      {
        isResolved: true,
        resolvedByMemberId: member.id,
        resolvedAt: new Date(),
      },
      { transaction },
    );

    // Resolve all replies in cascade
    await this.documentCommentModel.update(
      {
        isResolved: true,
        resolvedByMemberId: member.id,
        resolvedAt: new Date(),
      },
      {
        where: {
          parentCommentId: commentId,
        },
        transaction,
      },
    );

    // Reload comment with resolvedBy
    await comment.reload({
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
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'firstName', 'lastName'],
            },
          ],
        },
      ],
      transaction,
    });

    return {
      id: comment.id,
      documentId: comment.documentId,
      documentVersionId: comment.documentVersionId,
      parentCommentId: comment.parentCommentId,
      content: comment.content,
      isResolved: comment.isResolved,
      resolvedAt: comment.resolvedAt ? comment.resolvedAt.toISOString() : null,
      mentions: comment.mentions,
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
      createdAt: comment.createdAt.toISOString(),
      updatedAt: comment.updatedAt.toISOString(),
    };
  }
}
