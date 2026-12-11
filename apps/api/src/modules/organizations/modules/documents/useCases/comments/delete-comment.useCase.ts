import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import DocumentComment from '../../../../../../database/models/document-comment.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import { Sequelize } from 'sequelize-typescript';

type Params = {
  organizationId: string;
  commentId: string;
  userId: string;
  /** Caller's membership id, already loaded by OrganizationPermissionsGuard; looked up when absent. */
  memberId?: string;
};

type Response = {
  success: boolean;
};

@Injectable()
export class DeleteCommentUseCase implements IUseCase<Params, Response> {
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

    // Find comment with replies count
    const comment = await this.documentCommentModel.findByPk(commentId, {
      include: [
        {
          model: DocumentComment,
          as: 'replies',
          attributes: ['id'],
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
        'errors.comments.onlyAuthorCanDelete',
      );
    }

    // Check if comment has replies
    const hasReplies = comment.replies && comment.replies.length > 0;

    if (hasReplies) {
      // If has replies, mark as deleted instead of actually deleting
      await comment.update(
        {
          content: '[Comentário deletado]',
          mentions: [],
        },
        { transaction },
      );
    } else {
      // If no replies, delete permanently
      await comment.destroy({ transaction });
    }

    return {
      success: true,
    };
  }
}
