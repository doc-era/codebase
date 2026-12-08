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
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { cn } from "@/lib/utils";
import { use } from "react";
import { PanelError } from "@/components/de";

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
  const { data: notificationsData, isLoading, isError, refetch, isRefetching } = useNotificationsQuery({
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
    <div className="space-y-6 @container min-w-0 overflow-x-hidden p-4 @[600px]:p-6">
      {/* Header */}
      <div className="relative overflow-hidden rounded-lg border bg-gradient-to-br from-card via-card to-muted/20 p-4 sm:p-6 shadow-sm">
        {/* Gradiente sutil de fundo */}
        <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5 opacity-50" />
        
        <div className="relative flex flex-col @[600px]:flex-row @[600px]:items-center @[600px]:justify-between gap-4 sm:gap-6">
          <div className="flex-1 min-w-0 space-y-1 sm:space-y-2">
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight">
              <span className="bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text text-transparent">
                Notificações
              </span>
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Acompanhe todas as suas notificações
            </p>
          </div>

          <Button
            variant="outline"
            onClick={handleMarkAllAsRead}
            disabled={markAllAsReadMutation.isPending}
            className="shadow-sm transition-all duration-200 hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <CheckCheck className="mr-2 h-4 w-4" />
            Marcar todas como lidas
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card variant="elevated" className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm sm:text-base font-medium">Filtros</span>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Tabs
              value={readFilter}
              onValueChange={(value) =>
                setReadFilter(value as "all" | "unread" | "read")
              }
              className="w-full sm:w-auto"
            >
              <TabsList className="grid w-full grid-cols-3 bg-muted/30 rounded-lg shadow-sm p-1.5">
                <TabsTrigger value="all" className="text-xs sm:text-sm transition-all duration-200 data-[state=active]:shadow-sm">
                  Todas
                </TabsTrigger>
                <TabsTrigger value="unread" className="text-xs sm:text-sm transition-all duration-200 data-[state=active]:shadow-sm">
                  Não lidas
                </TabsTrigger>
                <TabsTrigger value="read" className="text-xs sm:text-sm transition-all duration-200 data-[state=active]:shadow-sm">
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
              <SelectTrigger className="w-full sm:w-[180px] shadow-sm transition-all duration-200 hover:shadow-md">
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
      <Card variant="elevated" className="p-4 sm:p-5">
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-start gap-3 p-3 rounded-md border">
                <Skeleton variant="circular" className="h-2 w-2 flex-shrink-0 mt-1.5" />
                <Skeleton variant="circular" className="h-5 w-5 flex-shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton variant="text" className="h-4 w-3/4" />
                  <Skeleton variant="text" className="h-3 w-full" />
                  <Skeleton variant="text" className="h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : isError && !notificationsData ? (
          <PanelError title="Não foi possível carregar as notificações" onRetry={refetch} retrying={isRefetching} />
        ) : notifications.length === 0 ? (
          <div className="py-8 sm:py-12">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Bell className="h-8 w-8 sm:h-10 sm:w-10" />
                </EmptyMedia>
                <EmptyTitle>
                  Nenhuma notificação encontrada
                </EmptyTitle>
                <EmptyDescription>
                  {readFilter === "unread"
                    ? "Você não tem notificações não lidas"
                    : "Não há notificações para exibir"}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        ) : (
          <div className="space-y-1 sm:space-y-2">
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
                className={cn(
                  currentPage === 1
                    ? "pointer-events-none opacity-50"
                    : "cursor-pointer shadow-sm transition-all duration-200 hover:shadow-md"
                )}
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
                    className="cursor-pointer shadow-sm transition-all duration-200 hover:shadow-md"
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
                className={cn(
                  currentPage === totalPages
                    ? "pointer-events-none opacity-50"
                    : "cursor-pointer shadow-sm transition-all duration-200 hover:shadow-md"
                )}
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      )}

      {/* Results info */}
      {pagination && (
        <div className="text-center text-xs sm:text-sm text-muted-foreground">
          Mostrando {notifications.length} de {pagination.total} notificação
          {pagination.total !== 1 ? "ões" : ""}
        </div>
      )}
    </div>
  );
}
