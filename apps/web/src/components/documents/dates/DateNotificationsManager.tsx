"use client";

import { useState } from "react";
import { Bell, Plus, X, Edit2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InlineError } from "@/components/de";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useListDateNotificationsQuery } from "@/hooks/api/documents/date-notifications/use-list-date-notifications.query";
import { useCreateDateNotificationMutation } from "@/hooks/api/documents/date-notifications/use-create-date-notification.mutation";
import { useUpdateDateNotificationMutation } from "@/hooks/api/documents/date-notifications/use-update-date-notification.mutation";
import { useDeleteDateNotificationMutation } from "@/hooks/api/documents/date-notifications/use-delete-date-notification.mutation";

interface DateNotificationsManagerProps {
  organizationId: string;
  documentId: string;
  dateId: string;
}

const UNIT_LABELS = {
  hours: "hora(s)",
  days: "dia(s)",
  months: "mês(es)",
};

export const DateNotificationsManager = ({
  organizationId,
  documentId,
  dateId,
}: DateNotificationsManagerProps) => {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notificationValue, setNotificationValue] = useState("");
  const [notificationUnit, setNotificationUnit] = useState<
    "hours" | "days" | "months"
  >("days");

  const { data, isLoading, isError, refetch, isRefetching } = useListDateNotificationsQuery({
    organizationId,
    documentId,
    dateId,
  });

  const createMutation = useCreateDateNotificationMutation({
    organizationId,
    documentId,
    dateId,
  });

  // Create mutation hooks for each notification dynamically
  const notifications = data?.notifications || [];

  // We need to use a single mutation hook and pass the ID dynamically
  // Create a state to track which notification is being updated/deleted
  const [targetNotificationId, setTargetNotificationId] = useState<
    string | null
  >(null);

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

  const handleAdd = () => {
    const value = parseInt(notificationValue);
    if (!value || value < 1) return;

    createMutation.mutate(
      {
        notificationValue: value,
        notificationUnit,
      },
      {
        onSuccess: () => {
          setNotificationValue("");
          setNotificationUnit("days");
          setIsAdding(false);
        },
      }
    );
  };

  const handleEdit = (notification: {
    id: string;
    notificationValue: number;
    notificationUnit: "hours" | "days" | "months";
  }) => {
    setEditingId(notification.id);
    setNotificationValue(notification.notificationValue.toString());
    setNotificationUnit(notification.notificationUnit);
  };

  const handleSaveEdit = (notificationId: string) => {
    const value = parseInt(notificationValue);
    if (!value || value < 1) return;

    setTargetNotificationId(notificationId);

    updateMutation.mutate(
      {
        notificationValue: value,
        notificationUnit,
      },
      {
        onSuccess: () => {
          setEditingId(null);
          setNotificationValue("");
          setNotificationUnit("days");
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
    setNotificationValue("");
    setNotificationUnit("days");
  };

  const handleRemove = (notificationId: string) => {
    setTargetNotificationId(notificationId);

    deleteMutation.mutate(undefined, {
      onSettled: () => {
        setTargetNotificationId(null);
      },
    });
  };

  const handleCancel = () => {
    setIsAdding(false);
    setNotificationValue("");
    setNotificationUnit("days");
  };

  if (isLoading) {
    return (
      <div className="text-sm text-muted-foreground">
        Carregando notificações...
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
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Bell className="h-4 w-4" />
          Notificações
        </div>
        {!isAdding && !editingId && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsAdding(true)}
            disabled={createMutation.isPending}
          >
            <Plus className="h-3 w-3 mr-1" />
            Adicionar
          </Button>
        )}
      </div>

      {/* Existing notifications */}
      {notifications.length > 0 && (
        <div className="space-y-2">
          {notifications.map((notification) => {
            const isEditing = editingId === notification.id;

            if (isEditing) {
              return (
                <div
                  key={notification.id}
                  className="flex items-end gap-2 p-3 border rounded-md bg-muted/50"
                >
                  <div className="flex-1 grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-xs">Valor</Label>
                      <Input
                        type="number"
                        min="1"
                        value={notificationValue}
                        onChange={(e) => setNotificationValue(e.target.value)}
                        placeholder="Ex: 1"
                        className="h-8"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Unidade</Label>
                      <Select
                        value={notificationUnit}
                        onValueChange={(value: "hours" | "days" | "months") =>
                          setNotificationUnit(value)
                        }
                      >
                        <SelectTrigger className="h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="hours">Hora(s)</SelectItem>
                          <SelectItem value="days">Dia(s)</SelectItem>
                          <SelectItem value="months">Mês(es)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    onClick={() => handleSaveEdit(notification.id)}
                    className="h-8"
                  >
                    <Check className="h-3 w-3" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleCancelEdit}
                    className="h-8"
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              );
            }

            return (
              <div
                key={notification.id}
                className="flex items-center justify-between p-2 border rounded-md hover:bg-muted/50 transition-colors"
              >
                <span className="text-sm">
                  {notification.notificationValue}{" "}
                  {UNIT_LABELS[notification.notificationUnit]} de antecedência
                </span>
                <div className="flex gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleEdit(notification)}
                    disabled={isAdding || !!editingId}
                  >
                    <Edit2 className="h-3 w-3" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemove(notification.id)}
                    disabled={isAdding || !!editingId}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add new notification form */}
      {isAdding && (
        <div className="flex items-end gap-2 p-3 border rounded-md bg-muted/50">
          <div className="flex-1 grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Valor</Label>
              <Input
                type="number"
                min="1"
                value={notificationValue}
                onChange={(e) => setNotificationValue(e.target.value)}
                placeholder="Ex: 1"
                className="h-8"
                autoFocus
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Unidade</Label>
              <Select
                value={notificationUnit}
                onValueChange={(value: "days" | "months") =>
                  setNotificationUnit(value)
                }
              >
                <SelectTrigger className="h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="days">Dia(s)</SelectItem>
                  <SelectItem value="months">Mês(es)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={handleAdd}
            disabled={createMutation.isPending}
            className="h-8"
          >
            <Plus className="h-3 w-3" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleCancel}
            className="h-8"
          >
            <X className="h-3 w-3" />
          </Button>
        </div>
      )}

      {notifications.length === 0 && !isAdding && (
        <p className="text-sm text-muted-foreground">
          Nenhuma notificação configurada
        </p>
      )}
    </div>
  );
};
