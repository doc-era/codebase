"use client";

import { useMemo } from "react";
import { createTranslator, useLocale, useMessages, useTranslations } from "next-intl";
import type { MessageKey } from "@doc-era/i18n";
import { Notification, NotificationSeverity } from "@/types/notification";
import { getNotificationIcon, useNotificationTime } from "@/lib/notifications";
import { cn } from "@/lib/utils";

/** Severity colour in the Doc Era tokens: the unread dot and the icon. */
const SEVERITY: Record<NotificationSeverity, { dot: string; icon: string }> = {
  [NotificationSeverity.INFO]: { dot: "bg-de-brand", icon: "bg-de-brand-soft text-de-brand-ink" },
  [NotificationSeverity.SUCCESS]: { dot: "bg-de-success", icon: "bg-de-success-soft text-de-success" },
  [NotificationSeverity.WARNING]: { dot: "bg-de-warning", icon: "bg-de-warning-soft text-de-warning" },
  [NotificationSeverity.ERROR]: { dot: "bg-de-danger", icon: "bg-de-danger-soft text-de-danger" },
};

/**
 * Translates a stored notification key without the app-wide error reporting.
 * use-intl does not throw on a formatting error (e.g. an old row whose
 * messageParams lack an argument the current message needs): it reports it to
 * onError and returns the key path. This translator records the failure
 * instead of logging it, so the caller can fall back to the stored text.
 */
function useQuietTranslate() {
  const locale = useLocale();
  const messages = useMessages();
  return useMemo(() => {
    const state = { failed: false };
    const t = createTranslator({
      locale,
      messages,
      onError: () => {
        state.failed = true;
      },
    });
    return (key: MessageKey, params: Record<string, string | number>): string | null => {
      if (!t.has(key)) return null;
      state.failed = false;
      const text = t(key, params);
      return state.failed || text === key ? null : text;
    };
  }, [locale, messages]);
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
  const translate = useQuietTranslate();
  const formatNotificationTime = useNotificationTime();
  // The API stores a catalog key (notifications.*) whose .title/.description
  // render in the viewer's language; old rows, unknown keys or params that no
  // longer fit the message fall back to the text stored at creation.
  const params = notification.messageParams ?? {};
  const key = notification.messageKey;
  const title = (key && translate(`${key}.title` as MessageKey, params)) || notification.title;
  const description = (key && translate(`${key}.description` as MessageKey, params)) || notification.description;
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
              <span className="sr-only">{t("org.notifications.unread")}</span>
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
