export interface PdfAnnotation {
  page: number;
  rects: Array<{
    x: number;
    y: number;
    width: number;
    height: number;
  }>;
  text: string;
  color?: string;
}

export interface DocumentComment {
  id: string;
  documentId: string;
  documentVersionId: string | null;
  parentCommentId: string | null;
  content: string;
  isResolved: boolean;
  resolvedAt: string | null;
  mentions: string[];
  annotation?: PdfAnnotation | null;
  commentNumber?: number | null;
  author: {
    id: string;
    name: string;
    email: string;
  };
  resolvedBy: {
    id: string;
    name: string;
  } | null;
  repliesCount?: number;
  replies?: DocumentComment[];
  createdAt: string;
  updatedAt: string;
}

export interface CommentsPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CommentsListResponse {
  comments: DocumentComment[];
  pagination: CommentsPagination;
}

export interface CommentRepliesResponse {
  replies: DocumentComment[];
}
