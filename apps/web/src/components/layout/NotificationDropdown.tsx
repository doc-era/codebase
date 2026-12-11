"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Bell, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useNotificationsQuery } from "@/hooks/api/notifications/use-notifications.query";
import { useUnreadCountQuery } from "@/hooks/api/notifications/use-unread-count.query";
import { useMarkAsReadMutation } from "@/hooks/api/notifications/use-mark-as-read.mutation";
import { useMarkAllAsReadMutation } from "@/hooks/api/notifications/use-mark-all-as-read.mutation";
import { NotificationItem } from "@/components/notifications/NotificationItem";
import { getNotificationLink } from "@/lib/notifications";
import { PanelError } from "@/components/de";

export function NotificationDropdown() {
  const t = useTranslations();
  const router = useRouter();
  const { currentOrganization } = useOrganization();
  const [open, setOpen] = useState(false);

  // Queries
  const {
    data: notificationsData,
    isLoading: isLoadingNotifications,
    isError,
    refetch,
    isRefetching,
  } =
    useNotificationsQuery({
      organizationId: currentOrganization?.id || "",
      page: 1,
      limit: 5,
      enabled: !!currentOrganization?.id && open,
    });

  const { data: unreadCountData } = useUnreadCountQuery({
    organizationId: currentOrganization?.id || "",
    enabled: !!currentOrganization?.id,
  });

  // Mutations
  const markAsReadMutation = useMarkAsReadMutation();
  const markAllAsReadMutation = useMarkAllAsReadMutation();

  const notifications = notificationsData?.data || [];
  const unreadCount = unreadCountData?.count || 0;
  const hasUnread = unreadCount > 0;

  const handleNotificationClick = (notificationId: string) => {
    if (!currentOrganization?.id) return;

    // Mark as read
    markAsReadMutation.mutate({
      organizationId: currentOrganization.id,
      notificationId,
    });

    // Find notification and navigate if it has a link
    const notification = notifications.find((n) => n.id === notificationId);
    if (notification) {
      const link = getNotificationLink(notification, currentOrganization.id);
      if (link) {
        setOpen(false);
        router.push(link);
      }
    }
  };

  const handleMarkAllAsRead = () => {
    if (!currentOrganization?.id || unreadCount === 0) return;

    markAllAsReadMutation.mutate({
      organizationId: currentOrganization.id,
    });
  };

  const handleViewAll = () => {
    if (!currentOrganization?.id) return;
    setOpen(false);
    router.push(`/dashboard/${currentOrganization.id}/notifications`);
  };

  // Don't show dropdown if no organization
  if (!currentOrganization?.id) {
    return null;
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative h-9 w-9">
          <Bell className="h-5 w-5" />
          {hasUnread && (
            <span className="absolute top-[-2px] right-0 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] font-medium text-destructive-foreground">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
          <span className="sr-only">{t("org.notifications.title")}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between px-4 py-3">
          <h3 className="font-semibold">{t("org.notifications.title")}</h3>
          <div className="flex items-center gap-2">
            {hasUnread && (
              <span className="text-xs text-muted-foreground">
                {t("org.notifications.newCount", { count: unreadCount })}
              </span>
            )}
            {hasUnread && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={handleMarkAllAsRead}
                disabled={markAllAsReadMutation.isPending}
              >
                <CheckCheck className="mr-1 h-3 w-3" />
                {t("org.notifications.markAll")}
              </Button>
            )}
          </div>
        </div>
        <Separator />

        <ScrollArea className="h-[300px]">
          {isLoadingNotifications ? (
            <div className="space-y-2 p-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="flex items-start gap-3 p-2">
                  <Skeleton className="h-2 w-2 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : isError && !notificationsData ? (
            <PanelError title={t("org.notifications.loadError")} onRetry={refetch} retrying={isRefetching} className="py-6" />
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-8 text-center">
              <Bell className="mb-2 h-8 w-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                {t("org.notifications.dropdownEmpty")}
              </p>
            </div>
          ) : (
            <div className="space-y-1 p-2">
              {notifications.map((notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  onClick={() => handleNotificationClick(notification.id)}
                  compact
                />
              ))}
            </div>
          )}
        </ScrollArea>

        <Separator />
        <div className="p-2">
          <Button
            variant="ghost"
            className="w-full justify-center text-sm"
            onClick={handleViewAll}
          >
            {t("org.notifications.viewAll")}
          </Button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
