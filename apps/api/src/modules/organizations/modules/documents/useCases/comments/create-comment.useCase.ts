import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import DocumentComment from '../../../../../../database/models/document-comment.model';
import Document from '../../../../../../database/models/document.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import User from '../../../../../../database/models/user.model';
import { CheckDocumentAccessUseCase } from '../check-document-access.useCase';
import { CommentCreatedPublisher } from '../../events/commentCreated.publisher';
import { Sequelize } from 'sequelize-typescript';

type Params = {
  organizationId: string;
  documentId: string;
  documentVersionId?: string;
  parentCommentId?: string;
  content: string;
  userId: string;
  /** Caller's membership id, already loaded by OrganizationPermissionsGuard; looked up when absent. */
  memberId?: string;
  annotation?: any;
};

type Response = {
  id: string;
  documentId: string;
  documentVersionId: string | null;
  parentCommentId: string | null;
  content: string;
  isResolved: boolean;
  mentions: string[];
  annotation: any | null;
  commentNumber: number | null;
  author: {
    id: string;
    name: string;
    email: string;
  };
  createdAt: string;
  updatedAt: string;
};

@Injectable()
export class CreateCommentUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(DocumentComment)
    private readonly documentCommentModel: typeof DocumentComment,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentVersion)
    private readonly documentVersionModel: typeof DocumentVersion,
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
    private readonly checkDocumentAccessUseCase: CheckDocumentAccessUseCase,
    private readonly commentCreatedPublisher: CommentCreatedPublisher,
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

    const {
      organizationId,
      documentId,
      documentVersionId,
      parentCommentId,
      content,
      userId,
      annotation,
    } = params;

    // Validate document exists and user has access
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

    // Get the document to ensure it exists
    const document = await this.documentModel.findOne({
      where: { id: documentId, organizationId },
      transaction,
    });

    if (!document) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.documents.notFound');
    }

    // If documentVersionId is provided, validate it exists and belongs to the document
    if (documentVersionId) {
      const version = await this.documentVersionModel.findOne({
        where: { id: documentVersionId, documentId },
        transaction,
      });

      if (!version) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.comments.versionNotFound',
        );
      }
    }

    // If parentCommentId is provided, validate parent comment exists
    if (parentCommentId) {
      const parentComment = await this.documentCommentModel.findOne({
        where: { id: parentCommentId, documentId },
        transaction,
      });

      if (!parentComment) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.comments.parentNotFound',
        );
      }
    }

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

    // Extract mentions from content
    // Pattern: @[MemberName](memberId)
    const mentionRegex = /@\[([^\]]+)\]\(([^)]+)\)/g;
    const mentions: string[] = [];
    let match;

    while ((match = mentionRegex.exec(content)) !== null) {
      const memberId = match[2];
      if (memberId && !mentions.includes(memberId)) {
        mentions.push(memberId);
      }
    }

    // Generate comment number for root comments only (not replies)
    let commentNumber: number | null = null;
    if (!parentCommentId) {
      const maxCommentResult = await this.documentCommentModel.findOne({
        attributes: [
          [
            this.sequelize.fn('MAX', this.sequelize.col('comment_number')),
            'maxNumber',
          ],
        ],
        where: {
          documentId,
          parentCommentId: null,
        },
        raw: true,
        transaction,
      });

      const maxNumber = (maxCommentResult as any)?.maxNumber || 0;
      commentNumber = maxNumber + 1;
    }

    // Create comment
    const comment = await this.documentCommentModel.create(
      {
        documentId,
        documentVersionId: documentVersionId || null,
        authorMemberId: member.id,
        content,
        parentCommentId: parentCommentId || null,
        mentions,
        annotation: annotation || null,
        commentNumber,
        isResolved: false,
      },
      { transaction },
    );

    // Load comment with associations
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
      ],
      transaction,
    });

    const authorName = `${comment.author.user.firstName} ${comment.author.user.lastName}`;
    await this.commentCreatedPublisher.execute(
      {
        organizationId,
        documentId: comment.documentId,
        documentName: document.name,
        commentId: comment.id,
        parentCommentId: comment.parentCommentId || undefined,
        authorMemberId: comment.authorMemberId,
        authorName,
        mentions: comment.mentions,
      },
      transaction,
    );

    return {
      id: comment.id,
      documentId: comment.documentId,
      documentVersionId: comment.documentVersionId,
      parentCommentId: comment.parentCommentId,
      content: comment.content,
      isResolved: comment.isResolved,
      mentions: comment.mentions,
      annotation: comment.annotation,
      commentNumber: comment.commentNumber,
      author: {
        id: comment.author.id,
        name: authorName,
        email: comment.author.user.email,
      },
      createdAt: comment.createdAt.toISOString(),
      updatedAt: comment.updatedAt.toISOString(),
    };
  }
}
