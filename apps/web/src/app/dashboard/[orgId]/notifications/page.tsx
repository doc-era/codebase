"use client";

import { use, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { Button, Panel, PanelEmpty, PanelError, SkeletonLine } from "@/components/de";
import { NativeSelect, PageHeader } from "@/components/customers/ui";
import { Pager, chipClass } from "@/components/signatures/SignaturesShell";
import { useNotificationsQuery } from "@/hooks/api/notifications/use-notifications.query";
import { useMarkAsReadMutation } from "@/hooks/api/notifications/use-mark-as-read.mutation";
import { useMarkAllAsReadMutation } from "@/hooks/api/notifications/use-mark-all-as-read.mutation";
import { NotificationItem } from "@/components/notifications/NotificationItem";
import { NotificationSeverity } from "@/types/notification";

const READ_FILTERS: { id: "all" | "unread" | "read"; label: string }[] = [
  { id: "all", label: "Todas" },
  { id: "unread", label: "Não lidas" },
  { id: "read", label: "Lidas" },
];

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
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
      <PageHeader
        title="Notificações"
        description="Acompanhe todas as suas notificações"
        actions={
          <Button onClick={handleMarkAllAsRead} disabled={markAllAsReadMutation.isPending}>
            <CheckCheck strokeWidth={1.75} aria-hidden="true" />
            Marcar todas como lidas
          </Button>
        }
      />

      <Panel aria-label="Lista de notificações">
        <div className="flex flex-wrap items-center gap-3 border-b border-de-border px-4 py-3">
          <div role="group" aria-label="Filtrar por leitura" className="flex flex-wrap gap-1.5">
            {READ_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={readFilter === f.id}
                className={chipClass(readFilter === f.id)}
                onClick={() => setReadFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-[13px] text-de-ink-muted">
            Severidade
            <NativeSelect
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as NotificationSeverity | "all")}
            >
              <option value="all">Todas</option>
              <option value={NotificationSeverity.INFO}>Info</option>
              <option value={NotificationSeverity.SUCCESS}>Sucesso</option>
              <option value={NotificationSeverity.WARNING}>Aviso</option>
              <option value={NotificationSeverity.ERROR}>Erro</option>
            </NativeSelect>
          </label>
          {pagination && (
            <span className="ml-auto font-de-mono text-xs text-de-ink-muted">
              Mostrando {notifications.length} de {pagination.total}{" "}
              {pagination.total === 1 ? "notificação" : "notificações"}
            </span>
          )}
        </div>

        {isLoading ? (
          <div className="flex flex-col gap-3 p-4" aria-busy="true" aria-label="Carregando notificações">
            {[0, 1, 2, 3, 4].map((i) => (
              <SkeletonLine key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : isError && !notificationsData ? (
          <PanelError title="Não foi possível carregar as notificações" onRetry={refetch} retrying={isRefetching} />
        ) : notifications.length === 0 ? (
          <PanelEmpty icon={<Bell strokeWidth={1.75} />} title="Nenhuma notificação encontrada">
            {readFilter === "unread"
              ? "Você não tem notificações não lidas"
              : "Não há notificações para exibir"}
          </PanelEmpty>
        ) : (
          <ul className="m-0 list-none p-0">
            {notifications.map((notification) => (
              <li key={notification.id} className="border-t border-de-border first:border-t-0">
                <NotificationItem
                  notification={notification}
                  onClick={() => handleNotificationClick(notification.id)}
                />
              </li>
            ))}
          </ul>
        )}

        {pagination && <Pager page={currentPage} totalPages={totalPages} onPage={handlePageChange} />}
      </Panel>
    </div>
  );
}
