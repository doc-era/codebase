"use client";

import { useState } from "react";
import { Bell, CheckCheck, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { useNotificationsQuery } from "@/hooks/api/notifications/use-notifications.query";
import { useMarkAsReadMutation } from "@/hooks/api/notifications/use-mark-as-read.mutation";
import { useMarkAllAsReadMutation } from "@/hooks/api/notifications/use-mark-all-as-read.mutation";
import { NotificationItem } from "@/components/notifications/NotificationItem";
import { NotificationSeverity } from "@/types/notification";
import { use } from "react";

type Props = {
  params: Promise<{ orgId: string }>;
};
export default function NotificationsPage({ params }: Props) {
  const { orgId: organizationId } = use(params);

  const [page, setPage] = useState(1);
  const [readFilter, setReadFilter] = useState<"all" | "unread" | "read">(
    "all"
  );
  const [severityFilter, setSeverityFilter] = useState<
    NotificationSeverity | "all"
  >("all");

  const limit = 20;

  // Determine isRead filter
  const isRead =
    readFilter === "all" ? undefined : readFilter === "read" ? true : false;

  // Determine severity filter
  const severity = severityFilter === "all" ? undefined : severityFilter;

  // Queries
  const { data: notificationsData, isLoading } = useNotificationsQuery({
    organizationId,
    page,
    limit,
    isRead,
    severity,
  });

  // Mutations
  const markAsReadMutation = useMarkAsReadMutation();
  const markAllAsReadMutation = useMarkAllAsReadMutation();

  const notifications = notificationsData?.data || [];
  const pagination = notificationsData?.pagination;

  const handleNotificationClick = (notificationId: string) => {
    const notification = notifications.find((n) => n.id === notificationId);
    if (notification && !notification.readAt) {
      markAsReadMutation.mutate({
        organizationId,
        notificationId,
      });
    }
  };

  const handleMarkAllAsRead = () => {
    markAllAsReadMutation.mutate({ organizationId });
  };

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const totalPages = pagination?.totalPages || 1;
  const currentPage = pagination?.page || 1;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Notificações</h1>
          <p className="text-muted-foreground">
            Acompanhe todas as suas notificações
          </p>
        </div>

        <Button
          variant="outline"
          onClick={handleMarkAllAsRead}
          disabled={markAllAsReadMutation.isPending}
        >
          <CheckCheck className="mr-2 h-4 w-4" />
          Marcar todas como lidas
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium">Filtros</span>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Tabs
              value={readFilter}
              onValueChange={(value) =>
                setReadFilter(value as "all" | "unread" | "read")
              }
              className="w-full sm:w-auto"
            >
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="all" className="text-xs">
                  Todas
                </TabsTrigger>
                <TabsTrigger value="unread" className="text-xs">
                  Não lidas
                </TabsTrigger>
                <TabsTrigger value="read" className="text-xs">
                  Lidas
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <Select
              value={severityFilter}
              onValueChange={(value) =>
                setSeverityFilter(value as NotificationSeverity | "all")
              }
            >
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue placeholder="Severidade" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                <SelectItem value={NotificationSeverity.INFO}>Info</SelectItem>
                <SelectItem value={NotificationSeverity.SUCCESS}>
                  Sucesso
                </SelectItem>
                <SelectItem value={NotificationSeverity.WARNING}>
                  Aviso
                </SelectItem>
                <SelectItem value={NotificationSeverity.ERROR}>Erro</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {/* Notifications List */}
      <Card className="p-4">
        {isLoading ? (
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-start gap-3 p-3">
                <Skeleton className="h-2 w-2 rounded-full" />
                <Skeleton className="h-5 w-5" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Bell className="mb-4 h-16 w-16 text-muted-foreground" />
            <h3 className="mb-2 text-lg font-semibold">
              Nenhuma notificação encontrada
            </h3>
            <p className="text-sm text-muted-foreground">
              {readFilter === "unread"
                ? "Você não tem notificações não lidas"
                : "Não há notificações para exibir"}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {notifications.map((notification) => (
              <NotificationItem
                key={notification.id}
                notification={notification}
                onClick={() => handleNotificationClick(notification.id)}
              />
            ))}
          </div>
        )}
      </Card>

      {/* Pagination */}
      {pagination && totalPages > 1 && (
        <Pagination>
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
                className={
                  currentPage === 1
                    ? "pointer-events-none opacity-50"
                    : "cursor-pointer"
                }
              />
            </PaginationItem>

            {[...Array(Math.min(totalPages, 5))].map((_, i) => {
              let pageNumber: number;

              if (totalPages <= 5) {
                pageNumber = i + 1;
              } else if (currentPage <= 3) {
                pageNumber = i + 1;
              } else if (currentPage >= totalPages - 2) {
                pageNumber = totalPages - 4 + i;
              } else {
                pageNumber = currentPage - 2 + i;
              }

              return (
                <PaginationItem key={pageNumber}>
                  <PaginationLink
                    onClick={() => handlePageChange(pageNumber)}
                    isActive={currentPage === pageNumber}
                    className="cursor-pointer"
                  >
                    {pageNumber}
                  </PaginationLink>
                </PaginationItem>
              );
            })}

            {totalPages > 5 && currentPage < totalPages - 2 && (
              <PaginationItem>
                <PaginationEllipsis />
              </PaginationItem>
            )}

            <PaginationItem>
              <PaginationNext
                onClick={() =>
                  handlePageChange(Math.min(totalPages, currentPage + 1))
                }
                className={
                  currentPage === totalPages
                    ? "pointer-events-none opacity-50"
                    : "cursor-pointer"
                }
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      )}

      {/* Results info */}
      {pagination && (
        <div className="text-center text-sm text-muted-foreground">
          Mostrando {notifications.length} de {pagination.total} notificação
          {pagination.total !== 1 ? "ões" : ""}
        </div>
      )}
    </div>
  );
}
