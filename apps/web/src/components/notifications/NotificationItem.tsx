"use client";

import { Notification } from "@/types/notification";
import {
  getNotificationIcon,
  getNotificationSeverityColor,
  formatNotificationTime,
} from "@/lib/notifications";
import { cn } from "@/lib/utils";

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
  const Icon = getNotificationIcon(notification.type);
  const colors = getNotificationSeverityColor(notification.severity);
  const isUnread = !notification.readAt;
  const relativeTime = formatNotificationTime(notification.createdAt);

  const senderName = notification.sentByMember
    ? `${notification.sentByMember.user.firstName} ${notification.sentByMember.user.lastName}`
    : null;

  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full text-left rounded-md p-3 sm:p-3.5 transition-all duration-200 hover:bg-accent hover:shadow-sm",
        isUnread && "bg-muted/50",
        compact && "p-2"
      )}
    >
      <div className="flex items-start gap-3">
        {/* Unread indicator */}
        {isUnread && (
          <span
            className={cn(
              "mt-1.5 h-2 w-2 rounded-full flex-shrink-0",
              colors.dot
            )}
          />
        )}

        {/* Icon with severity color */}
        <div className={cn("mt-0.5 flex-shrink-0", colors.text)}>
          <Icon className={cn(compact ? "h-4 w-4" : "h-5 w-5")} />
        </div>

        {/* Content */}
        <div className="flex-1 space-y-1 min-w-0">
          <p
            className={cn(
              "font-medium leading-none",
              compact ? "text-xs" : "text-sm"
            )}
          >
            {notification.title}
          </p>

          <p
            className={cn(
              "text-muted-foreground",
              compact ? "text-xs line-clamp-1" : "text-sm line-clamp-2"
            )}
          >
            {notification.description}
          </p>

          <div
            className={cn(
              "flex items-center gap-2 text-muted-foreground",
              compact ? "text-xs" : "text-xs"
            )}
          >
            <span>{relativeTime}</span>
            {senderName && (
              <>
                <span>•</span>
                <span className="truncate">{senderName}</span>
              </>
            )}
          </div>
        </div>
      </div>
    </button>
  );
}
