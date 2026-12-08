"use client";

import { useState, type ReactNode } from "react";
import { Bell, Check, Pencil, Plus, X } from "lucide-react";
import { Button, InlineError, SectionAction, SkeletonLine } from "@/components/de";
import { cn } from "@/lib/utils";
import { useListDateNotificationsQuery } from "@/hooks/api/documents/date-notifications/use-list-date-notifications.query";
import { useCreateDateNotificationMutation } from "@/hooks/api/documents/date-notifications/use-create-date-notification.mutation";
import { useUpdateDateNotificationMutation } from "@/hooks/api/documents/date-notifications/use-update-date-notification.mutation";
import { useDeleteDateNotificationMutation } from "@/hooks/api/documents/date-notifications/use-delete-date-notification.mutation";
import { iconButtonClass, smallInputClass } from "../ui";

interface DateNotificationsManagerProps {
  organizationId: string;
  documentId: string;
  dateId: string;
}

type Unit = "hours" | "days" | "months";

const UNIT_LABELS: Record<Unit, string> = {
  hours: "hora(s)",
  days: "dia(s)",
  months: "mês(es)",
};

const fieldLabelClass = "text-xs leading-4 font-medium text-de-ink-muted";

/** Value + unit fields with confirm/cancel, used to add and to edit a reminder. */
function NotificationForm({
  value,
  unit,
  units,
  onValueChange,
  onUnitChange,
  onConfirm,
  onCancel,
  confirmLabel,
  confirmIcon,
  confirmDisabled,
  autoFocus,
}: {
  value: string;
  unit: Unit;
  units: Unit[];
  onValueChange: (value: string) => void;
  onUnitChange: (unit: Unit) => void;
  onConfirm: () => void;
  onCancel: () => void;
  confirmLabel: string;
  confirmIcon: ReactNode;
  confirmDisabled?: boolean;
  autoFocus?: boolean;
}) {
  return (
    <div className="flex items-end gap-2 rounded-de-md border border-de-border bg-de-surface-sunken p-2.5">
      <div className="grid flex-1 grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className={fieldLabelClass}>Valor</span>
          <input
            type="number"
            min="1"
            value={value}
            onChange={(e) => onValueChange(e.target.value)}
            placeholder="Ex: 1"
            className={smallInputClass}
            autoFocus={autoFocus}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className={fieldLabelClass}>Unidade</span>
          <select
            value={unit}
            onChange={(e) => onUnitChange(e.target.value as Unit)}
            className={cn(smallInputClass, "de-select")}
          >
            {units.map((u) => (
              <option key={u} value={u}>
                {UNIT_LABELS[u].charAt(0).toUpperCase() + UNIT_LABELS[u].slice(1)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Button variant="primary" size="sm" className="w-8 px-0" aria-label={confirmLabel} onClick={onConfirm} disabled={confirmDisabled}>
        {confirmIcon}
      </Button>
      <button type="button" className={iconButtonClass} aria-label="Cancelar" onClick={onCancel}>
        <X strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
}

export const DateNotificationsManager = ({ organizationId, documentId, dateId }: DateNotificationsManagerProps) => {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notificationValue, setNotificationValue] = useState("");
  const [notificationUnit, setNotificationUnit] = useState<Unit>("days");

  const { data, isLoading, isError, refetch, isRefetching } = useListDateNotificationsQuery({
    organizationId,
    documentId,
    dateId,
  });

  const createMutation = useCreateDateNotificationMutation({ organizationId, documentId, dateId });

  const notifications = data?.notifications || [];

  // One update/delete hook, pointed at the notification being changed.
  const [targetNotificationId, setTargetNotificationId] = useState<string | null>(null);

  const updateMutation = useUpdateDateNotificationMutation({
    organizationId,
    documentId,
    dateId,
    notificationId: targetNotificationId || "",
  });

  const deleteMutation = useDeleteDateNotificationMutation({
    organizationId,
    documentId,
    dateId,
    notificationId: targetNotificationId || "",
  });

  const resetForm = () => {
    setNotificationValue("");
    setNotificationUnit("days");
  };

  const handleAdd = () => {
    const value = parseInt(notificationValue);
    if (!value || value < 1) return;

    createMutation.mutate(
      { notificationValue: value, notificationUnit },
      {
        onSuccess: () => {
          resetForm();
          setIsAdding(false);
        },
      }
    );
  };

  const handleEdit = (notification: { id: string; notificationValue: number; notificationUnit: Unit }) => {
    setEditingId(notification.id);
    setNotificationValue(notification.notificationValue.toString());
    setNotificationUnit(notification.notificationUnit);
  };

  const handleSaveEdit = (notificationId: string) => {
    const value = parseInt(notificationValue);
    if (!value || value < 1) return;

    setTargetNotificationId(notificationId);

    updateMutation.mutate(
      { notificationValue: value, notificationUnit },
      {
        onSuccess: () => {
          setEditingId(null);
          resetForm();
          setTargetNotificationId(null);
        },
        onError: () => {
          setTargetNotificationId(null);
        },
      }
    );
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    resetForm();
  };

  const handleRemove = (notificationId: string) => {
    setTargetNotificationId(notificationId);
    deleteMutation.mutate(undefined, {
      onSettled: () => setTargetNotificationId(null),
    });
  };

  const handleCancel = () => {
    setIsAdding(false);
    resetForm();
  };

  if (isLoading) {
    return (
      <div className="flex flex-col gap-1.5" aria-busy="true" aria-label="Carregando notificações">
        <SkeletonLine className="h-4 w-24" />
        <SkeletonLine className="h-8 w-full" />
      </div>
    );
  }

  if (isError && !data) {
    return (
      <InlineError onRetry={refetch} retrying={isRefetching}>
        Não foi possível carregar as notificações.
      </InlineError>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-de-ink">
          <Bell className="size-3.5 text-de-ink-muted" strokeWidth={1.75} aria-hidden="true" />
          Notificações
        </span>
        {!isAdding && !editingId && (
          <SectionAction onClick={() => setIsAdding(true)} disabled={createMutation.isPending}>
            <Plus strokeWidth={2} aria-hidden="true" />
            Adicionar
          </SectionAction>
        )}
      </div>

      {notifications.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {notifications.map((notification) =>
            editingId === notification.id ? (
              <li key={notification.id}>
                <NotificationForm
                  value={notificationValue}
                  unit={notificationUnit}
                  units={["hours", "days", "months"]}
                  onValueChange={setNotificationValue}
                  onUnitChange={setNotificationUnit}
                  onConfirm={() => handleSaveEdit(notification.id)}
                  onCancel={handleCancelEdit}
                  confirmLabel="Salvar notificação"
                  confirmIcon={<Check strokeWidth={2} aria-hidden="true" />}
                />
              </li>
            ) : (
              <li
                key={notification.id}
                className="flex items-center justify-between gap-2 rounded-de-md border border-de-border py-1 pr-1 pl-2.5"
              >
                <span className="text-[13px] text-de-ink">
                  {notification.notificationValue} {UNIT_LABELS[notification.notificationUnit]} de antecedência
                </span>
                <div className="flex gap-0.5">
                  <button
                    type="button"
                    className={iconButtonClass}
                    aria-label="Editar notificação"
                    onClick={() => handleEdit(notification)}
                    disabled={isAdding || !!editingId}
                  >
                    <Pencil strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={cn(iconButtonClass, "hover:bg-de-danger-soft hover:text-de-danger")}
                    aria-label="Remover notificação"
                    onClick={() => handleRemove(notification.id)}
                    disabled={isAdding || !!editingId}
                  >
                    <X strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
              </li>
            )
          )}
        </ul>
      )}

      {isAdding && (
        <NotificationForm
          value={notificationValue}
          unit={notificationUnit}
          units={["days", "months"]}
          onValueChange={setNotificationValue}
          onUnitChange={setNotificationUnit}
          onConfirm={handleAdd}
          onCancel={handleCancel}
          confirmLabel="Adicionar notificação"
          confirmIcon={<Plus strokeWidth={2} aria-hidden="true" />}
          confirmDisabled={createMutation.isPending}
          autoFocus
        />
      )}

      {notifications.length === 0 && !isAdding && (
        <p className="m-0 text-[13px] text-de-ink-muted">Nenhuma notificação configurada</p>
      )}
    </div>
  );
};
