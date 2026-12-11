export enum NotificationType {
  DOCUMENT_UPLOADED = "document_uploaded",
  DOCUMENT_UPDATED = "document_updated",
  DOCUMENT_DELETED = "document_deleted",
  DOCUMENT_SHARED = "document_shared",
  DOCUMENT_DATE_REMINDER = "document_date_reminder",
  DOCUMENT_DATES_SUGGESTED = "document_dates_suggested",
  DOCUMENT_REQUEST_SUBMITTED = "document_request_submitted",
  TASK_ASSIGNED = "task_assigned",
  TASK_COMPLETED = "task_completed",
  ORGANIZATION_INVITATION = "organization_invitation",
  PAYMENT_DUE = "payment_due",
  SUBSCRIPTION_EXPIRING = "subscription_expiring",
  SYSTEM_ANNOUNCEMENT = "system_announcement",
}

export enum NotificationSeverity {
  INFO = "info",
  SUCCESS = "success",
  WARNING = "warning",
  ERROR = "error",
}

export interface Notification {
  id: string;
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  description: string;
  /**
   * Catalog key (e.g. "notifications.datesSuggested") with `.title` and
   * `.description` children; when present the web renders it in the viewer's
   * language, else the stored title/description.
   */
  messageKey?: string | null;
  messageParams?: Record<string, string | number> | null;
  metadata?: Record<string, unknown>;
  readAt?: string | null;
  priority: number;
  createdAt: string;
  sentByMember?: {
    id: string;
    user: {
      firstName: string;
      lastName: string;
    };
  } | null;
}

export interface NotificationListResponse {
  data: Notification[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface UnreadCountResponse {
  count: number;
}
