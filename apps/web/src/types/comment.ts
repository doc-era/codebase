export interface DocumentComment {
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
