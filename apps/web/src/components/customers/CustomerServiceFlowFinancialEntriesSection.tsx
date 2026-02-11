"use client";

import { useState } from "react";
import { DollarSign, Plus, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useCustomerServiceFlowFinancialEntriesQuery } from "@/hooks/api/customer-service-flows/use-customer-service-flow-financial-entries.query";
import { useCreateCustomerServiceFlowFinancialEntryMutation } from "@/hooks/api/customer-service-flows/use-create-customer-service-flow-financial-entry.mutation";
import { useUpdateCustomerServiceFlowFinancialEntryMutation } from "@/hooks/api/customer-service-flows/use-update-customer-service-flow-financial-entry.mutation";
import { useDeleteCustomerServiceFlowFinancialEntryMutation } from "@/hooks/api/customer-service-flows/use-delete-customer-service-flow-financial-entry.mutation";
import { CustomerServiceFlowFinancialEntryDialog } from "./CustomerServiceFlowFinancialEntryDialog";
import type { CustomerServiceFlowFinancialEntry } from "@/hooks/api/customer-service-flows/use-customer-service-flow-financial-entries.query";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { cn } from "@/lib/utils";

interface CustomerServiceFlowFinancialEntriesSectionProps {
  organizationId: string;
  customerId: string;
  customerServiceFlowId: string;
}

function formatMoney(amount: string, currency: string) {
  const n = Number(amount);
  if (Number.isNaN(n)) return amount;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: currency || "BRL",
  }).format(n);
}

export function CustomerServiceFlowFinancialEntriesSection({
  organizationId,
  customerId,
  customerServiceFlowId,
}: CustomerServiceFlowFinancialEntriesSectionProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingEntry, setEditingEntry] =
    useState<CustomerServiceFlowFinancialEntry | null>(null);
  const [deleteEntry, setDeleteEntry] =
    useState<CustomerServiceFlowFinancialEntry | null>(null);

  const { data: entries = [], isLoading } =
    useCustomerServiceFlowFinancialEntriesQuery(
      organizationId,
      customerId,
      customerServiceFlowId
    );

  const createMutation = useCreateCustomerServiceFlowFinancialEntryMutation({
    organizationId,
    customerId,
    customerServiceFlowId,
  });

  const updateMutation = useUpdateCustomerServiceFlowFinancialEntryMutation({
    organizationId,
    customerId,
    customerServiceFlowId,
  });

  const deleteMutation = useDeleteCustomerServiceFlowFinancialEntryMutation({
    organizationId,
    customerId,
    customerServiceFlowId,
  });

  const handleDialogSubmit = (data: {
    type: "revenue" | "cost";
    amount: number;
    currency: string;
    entryDate: string;
    description?: string;
    reference?: string;
  }) => {
    if (editingEntry) {
      updateMutation.mutate(
        {
          entryId: editingEntry.id,
          data: {
            type: data.type,
            amount: data.amount,
            currency: data.currency,
            entryDate: data.entryDate,
            description: data.description,
            reference: data.reference,
          },
        },
        {
          onSuccess: () => {
            setEditingEntry(null);
            setDialogOpen(false);
          },
        }
      );
    } else {
      createMutation.mutate(data, {
        onSuccess: () => setDialogOpen(false),
      });
    }
  };

  const handleConfirmDelete = () => {
    if (!deleteEntry) return;
    deleteMutation.mutate(deleteEntry.id, {
      onSuccess: () => setDeleteEntry(null),
    });
  };

  const totalRevenue = entries
    .filter((e) => e.type === "revenue")
    .reduce((acc, e) => acc + Number(e.amount), 0);
  const totalCost = entries
    .filter((e) => e.type === "cost")
    .reduce((acc, e) => acc + Number(e.amount), 0);

  return (
    <>
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h5 className="text-sm font-medium flex items-center gap-2">
            <DollarSign className="h-4 w-4" />
            Lançamentos financeiros
            {entries.length > 0 && (
              <span className="text-muted-foreground font-normal">
                ({entries.length})
              </span>
            )}
          </h5>
          <OrganizationPermissionGuard permission="customers.read">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setEditingEntry(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4 mr-2" />
              Adicionar
            </Button>
          </OrganizationPermissionGuard>
        </div>

        {isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : entries.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4">
            Nenhum lançamento. Adicione receitas ou custos desta contratação.
          </p>
        ) : (
          <div className="space-y-2">
            <div className="rounded-md border overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="text-left p-2 font-medium">Tipo</th>
                    <th className="text-right p-2 font-medium">Valor</th>
                    <th className="text-left p-2 font-medium">Data</th>
                    <th className="text-left p-2 font-medium hidden sm:table-cell">Descrição</th>
                    <th className="w-20 p-2" />
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <tr key={entry.id} className="border-b last:border-0">
                      <td className="p-2">
                        <span
                          className={cn(
                            "font-medium",
                            entry.type === "revenue"
                              ? "text-green-600"
                              : "text-amber-600"
                          )}
                        >
                          {entry.type === "revenue" ? "Receita" : "Custo"}
                        </span>
                      </td>
                      <td className="p-2 text-right font-mono">
                        {formatMoney(entry.amount, entry.currency)}
                      </td>
                      <td className="p-2">{entry.entryDate}</td>
                      <td className="p-2 hidden sm:table-cell text-muted-foreground truncate max-w-[120px]">
                        {entry.description || entry.reference || "—"}
                      </td>
                      <td className="p-2">
                        <OrganizationPermissionGuard permission="customers.read">
                          <div className="flex items-center gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              onClick={() => {
                                setEditingEntry(entry);
                                setDialogOpen(true);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-destructive hover:text-destructive"
                              onClick={() => setDeleteEntry(entry)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </OrganizationPermissionGuard>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex gap-4 text-sm pt-2">
              <span className="text-green-600 font-medium">
                Total receita: {formatMoney(String(totalRevenue), entries[0]?.currency || "BRL")}
              </span>
              <span className="text-amber-600 font-medium">
                Total custo: {formatMoney(String(totalCost), entries[0]?.currency || "BRL")}
              </span>
              <span className="text-muted-foreground">
                Saldo: {formatMoney(String(totalRevenue - totalCost), entries[0]?.currency || "BRL")}
              </span>
            </div>
          </div>
        )}
      </div>

      <CustomerServiceFlowFinancialEntryDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditingEntry(null);
        }}
        organizationId={organizationId}
        customerId={customerId}
        customerServiceFlowId={customerServiceFlowId}
        entry={editingEntry}
        onSubmit={handleDialogSubmit}
        isPending={createMutation.isPending || updateMutation.isPending}
      />

      <AlertDialog
        open={!!deleteEntry}
        onOpenChange={(open) => !open && setDeleteEntry(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir lançamento</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir este lançamento? Esta ação não pode
              ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={deleteMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? "Excluindo..." : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
