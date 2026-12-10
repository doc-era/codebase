"use client";

import { useTranslations } from "next-intl";
import type { MessageKey } from "@doc-era/i18n";
import { Notification, NotificationSeverity } from "@/types/notification";
import { getNotificationIcon, formatNotificationTime } from "@/lib/notifications";
import { cn } from "@/lib/utils";

/** Severity colour in the Doc Era tokens: the unread dot and the icon. */
const SEVERITY: Record<NotificationSeverity, { dot: string; icon: string }> = {
  [NotificationSeverity.INFO]: { dot: "bg-de-brand", icon: "bg-de-brand-soft text-de-brand-ink" },
  [NotificationSeverity.SUCCESS]: { dot: "bg-de-success", icon: "bg-de-success-soft text-de-success" },
  [NotificationSeverity.WARNING]: { dot: "bg-de-warning", icon: "bg-de-warning-soft text-de-warning" },
  [NotificationSeverity.ERROR]: { dot: "bg-de-danger", icon: "bg-de-danger-soft text-de-danger" },
};

type Translate = ReturnType<typeof useTranslations<never>>;

/** The catalog text for the notification's messageKey, else what the API stored. */
function notificationText(t: Translate, notification: Notification, part: "title" | "description"): string {
  const stored = notification[part];
  if (!notification.messageKey) return stored;
  // Dynamic on purpose: the API stores the key (see notifications.* in the catalog).
  const key = `${notification.messageKey}.${part}` as MessageKey;
  if (!t.has(key)) return stored;
  try {
    return t(key, notification.messageParams ?? {});
  } catch {
    return stored;
  }
}

interface NotificationItemProps {
  notification: Notification;
  onClick?: () => void;
  compact?: boolean;
}

export function NotificationItem({
  notification,
  onClick,
  compact = false,
}: NotificationItemProps) {
  const t = useTranslations();
  const title = notificationText(t, notification, "title");
  const description = notificationText(t, notification, "description");
  const Icon = getNotificationIcon(notification.type);
  const colors = SEVERITY[notification.severity] ?? SEVERITY[NotificationSeverity.INFO];
  const isUnread = !notification.readAt;
  const relativeTime = formatNotificationTime(notification.createdAt);

  const senderName = notification.sentByMember
    ? `${notification.sentByMember.user.firstName} ${notification.sentByMember.user.lastName}`
    : null;

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-start gap-3 text-left font-de-sans text-de-ink transition-colors hover:bg-de-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-de-focus-ring",
        compact ? "rounded-de-md p-2" : "px-4 py-3",
        isUnread && "bg-de-brand-soft/40"
      )}
    >
      <span
        className={cn(
          "grid shrink-0 place-items-center rounded-de-sm",
          compact ? "size-7 [&_svg]:size-3.5" : "size-8 [&_svg]:size-4",
          colors.icon
        )}
        aria-hidden="true"
      >
        <Icon strokeWidth={1.75} />
      </span>

      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={cn("flex items-center gap-2 font-medium", compact ? "text-xs leading-4" : "text-sm leading-5")}>
          <span className="min-w-0 break-words">{title}</span>
          {isUnread && (
            <span className={cn("size-2 shrink-0 rounded-full", colors.dot)}>
              <span className="sr-only">Não lida</span>
            </span>
          )}
        </span>

        <span
          className={cn(
            "text-de-ink-muted",
            compact ? "line-clamp-1 text-xs leading-4" : "line-clamp-2 text-[13px] leading-[18px]"
          )}
        >
          {description}
        </span>

        <span className="flex min-w-0 items-center gap-1.5 text-xs leading-4 text-de-ink-subtle">
          <span>{relativeTime}</span>
          {senderName && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{senderName}</span>
            </>
          )}
        </span>
      </span>
    </button>
  );
}
