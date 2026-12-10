import {
  FileUp,
  FileEdit,
  FileX,
  Share2,
  Calendar,
  ListTodo,
  CheckCircle,
  Mail,
  CreditCard,
  AlertCircle,
  Bell,
  ClipboardCheck,
  LucideIcon,
} from "lucide-react";
import {
  NotificationType,
  Notification,
} from "@/types/notification";

/**
 * Returns the appropriate Lucide icon for a notification type
 */
export function getNotificationIcon(type: NotificationType): LucideIcon {
  const iconMap: Record<NotificationType, LucideIcon> = {
    [NotificationType.DOCUMENT_UPLOADED]: FileUp,
    [NotificationType.DOCUMENT_UPDATED]: FileEdit,
    [NotificationType.DOCUMENT_DELETED]: FileX,
    [NotificationType.DOCUMENT_SHARED]: Share2,
    [NotificationType.DOCUMENT_DATE_REMINDER]: Calendar,
    [NotificationType.DOCUMENT_DATES_SUGGESTED]: Calendar,
    [NotificationType.TASK_ASSIGNED]: ListTodo,
    [NotificationType.TASK_COMPLETED]: CheckCircle,
    [NotificationType.ORGANIZATION_INVITATION]: Mail,
    [NotificationType.PAYMENT_DUE]: CreditCard,
    [NotificationType.SUBSCRIPTION_EXPIRING]: AlertCircle,
    [NotificationType.SYSTEM_ANNOUNCEMENT]: Bell,
    [NotificationType.DOCUMENT_REQUEST_SUBMITTED]: ClipboardCheck,
  };

  return iconMap[type] || Bell;
}

/**
 * Formats a date to relative time in Portuguese
 */
export function formatNotificationTime(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 60) {
    return "agora mesmo";
  }

  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) {
    return diffInMinutes === 1
      ? "1 minuto atrás"
      : `${diffInMinutes} minutos atrás`;
  }

  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) {
    return diffInHours === 1 ? "1 hora atrás" : `${diffInHours} horas atrás`;
  }

  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) {
    return diffInDays === 1 ? "1 dia atrás" : `${diffInDays} dias atrás`;
  }

  const diffInWeeks = Math.floor(diffInDays / 7);
  if (diffInWeeks < 4) {
    return diffInWeeks === 1
      ? "1 semana atrás"
      : `${diffInWeeks} semanas atrás`;
  }

  const diffInMonths = Math.floor(diffInDays / 30);
  if (diffInMonths < 12) {
    return diffInMonths === 1 ? "1 mês atrás" : `${diffInMonths} meses atrás`;
  }

  const diffInYears = Math.floor(diffInDays / 365);
  return diffInYears === 1 ? "1 ano atrás" : `${diffInYears} anos atrás`;
}

/**
 * Returns a link to the related resource for a notification
 * Returns null if no direct link is available
 */
export function getNotificationLink(
  notification: Notification,
  organizationId: string
): string | null {
  const { type, metadata } = notification;

  // Document-related notifications
  if (
    [
      NotificationType.DOCUMENT_UPLOADED,
      NotificationType.DOCUMENT_UPDATED,
      NotificationType.DOCUMENT_SHARED,
      NotificationType.DOCUMENT_DATES_SUGGESTED,
    ].includes(type)
  ) {
    return `/dashboard/${organizationId}/documents?itemId=${metadata?.documentId}&itemType=document`;
  }

  // A client sent a requested document through the portal
  if (type === NotificationType.DOCUMENT_REQUEST_SUBMITTED && metadata?.customerId) {
    return `/dashboard/${organizationId}/customers/${metadata.customerId}`;
  }

  // Task-related notifications
  if (
    type === NotificationType.TASK_ASSIGNED ||
    type === NotificationType.TASK_COMPLETED
  ) {
    // Client tasks (portal) open the client's page
    if (metadata?.customerId) {
      return `/dashboard/${organizationId}/customers/${metadata.customerId}`;
    }
    if (metadata?.taskId) {
      return `/${organizationId}/tasks/${metadata.taskId}`;
    }
  }

  // Subscription-related notifications
  if (
    [
      NotificationType.PAYMENT_DUE,
      NotificationType.SUBSCRIPTION_EXPIRING,
    ].includes(type)
  ) {
    return `/dashboard/${organizationId}/settings/subscription`;
  }

  // Organization invitation
  if (type === NotificationType.ORGANIZATION_INVITATION) {
    if (metadata?.invitationToken) {
      return `/invitations/${metadata.invitationToken}`;
    }
  }

  // Default: no specific link
  return null;
}
