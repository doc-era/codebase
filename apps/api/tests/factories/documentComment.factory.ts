import DocumentComment, {
  DocumentCommentAttributes,
} from '../../src/database/models/document-comment.model';

export const buildDocumentComment = ({
  data,
}: {
  data?: Partial<DocumentCommentAttributes>;
}) => {
  return DocumentComment.build({
    id: data?.id,
    documentId: data?.documentId,
    documentVersionId: data?.documentVersionId || null,
    authorMemberId: data?.authorMemberId,
    content: data?.content || 'Test comment content',
    parentCommentId: data?.parentCommentId || null,
    isResolved: data?.isResolved || false,
    resolvedByMemberId: data?.resolvedByMemberId || null,
    resolvedAt: data?.resolvedAt || null,
    mentions: data?.mentions || [],
    createdAt: new Date(),
    updatedAt: new Date(),
  });
};

export const createDocumentComment = async ({
  data,
}: {
  data?: Partial<DocumentCommentAttributes>;
}): Promise<DocumentComment> => {
  return await buildDocumentComment({ data }).save();
};
