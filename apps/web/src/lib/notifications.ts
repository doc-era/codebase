import { useTranslations } from "next-intl";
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
 * Relative time ("5 minutos atrás", "5 minutes ago") in the viewer's language.
 */
export function useNotificationTime() {
  const t = useTranslations();
  return (dateString: string): string => {
    const diffInSeconds = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
    if (diffInSeconds < 60) return t("org.notifications.time.now");

    const diffInMinutes = Math.floor(diffInSeconds / 60);
    if (diffInMinutes < 60) return t("org.notifications.time.minutes", { count: diffInMinutes });

    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return t("org.notifications.time.hours", { count: diffInHours });

    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 7) return t("org.notifications.time.days", { count: diffInDays });

    const diffInWeeks = Math.floor(diffInDays / 7);
    if (diffInWeeks < 4) return t("org.notifications.time.weeks", { count: diffInWeeks });

    const diffInMonths = Math.floor(diffInDays / 30);
    if (diffInMonths < 12) return t("org.notifications.time.months", { count: diffInMonths });

    return t("org.notifications.time.years", { count: Math.floor(diffInDays / 365) });
  };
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
