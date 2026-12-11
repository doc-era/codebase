"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { format, parseISO } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { Pencil, Trash2 } from "lucide-react";
import { Button, buttonClass, InlineError, SkeletonLine } from "@/components/de";
import { dialogClass, dialogTitleClass, iconButtonClass, tdClass, thClass } from "./ui";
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

interface CustomerServiceFlowFinancialEntriesSectionProps {
  organizationId: string;
  customerId: string;
  customerServiceFlowId: string;
}

function formatMoney(amount: string, currency: string, locale: string) {
  const n = Number(amount);
  if (Number.isNaN(n)) return amount;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currency || "BRL",
  }).format(n);
}

export function CustomerServiceFlowFinancialEntriesSection({
  organizationId,
  customerId,
  customerServiceFlowId,
}: CustomerServiceFlowFinancialEntriesSectionProps) {
  const t = useTranslations();
  const locale = useLocale();
  const dateLocale = useDateFnsLocale();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingEntry, setEditingEntry] =
    useState<CustomerServiceFlowFinancialEntry | null>(null);
  const [deleteEntry, setDeleteEntry] =
    useState<CustomerServiceFlowFinancialEntry | null>(null);

  const { data: entries = [], isLoading, isError, refetch, isRefetching } =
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

  const currency = entries[0]?.currency || "BRL";
  const totals = [
    { label: t("customers.customerFlows.entries.revenue"), value: totalRevenue },
    { label: t("customers.customerFlows.entries.cost"), value: totalCost },
    { label: t("customers.customerFlows.entries.balance"), value: totalRevenue - totalCost },
  ];

  return (
    <>
      <div className="flex items-center justify-between gap-3 border-t border-de-border bg-de-surface-sunken px-6 py-2.5">
        <h4 className="m-0 text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-muted uppercase">
          {t("customers.customerFlows.entries.title")}
        </h4>
        <OrganizationPermissionGuard permission="customers.read">
          <Button
            size="sm"
            onClick={() => {
              setEditingEntry(null);
              setDialogOpen(true);
            }}
          >
            {t("customers.customerFlows.entries.add")}
          </Button>
        </OrganizationPermissionGuard>
      </div>

      {isLoading ? (
        <SkeletonLine className="mx-6 my-4 h-24" />
      ) : isError ? (
        <InlineError onRetry={refetch} retrying={isRefetching} className="mx-6 my-4">
          {t("customers.customerFlows.entries.loadError")}
        </InlineError>
      ) : entries.length === 0 ? (
        <p className="m-0 px-6 py-4 text-[13px] text-de-ink-muted">
          {t("customers.customerFlows.entries.empty")}
        </p>
      ) : (
        <>
          <div className="overflow-x-auto border-t border-de-border">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={thClass}>{t("customers.customerFlows.entries.columns.type")}</th>
                  <th className={`${thClass} text-right`}>{t("customers.customerFlows.entries.columns.amount")}</th>
                  <th className={thClass}>{t("customers.customerFlows.entries.columns.date")}</th>
                  <th className={thClass}>{t("customers.customerFlows.entries.columns.description")}</th>
                  <th className={thClass}>
                    <span className="sr-only">{t("customers.customerFlows.entries.columns.actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-de-surface-hover">
                    <td className={tdClass}>{entry.type === "revenue" ? t("customers.customerFlows.entries.revenue") : t("customers.customerFlows.entries.cost")}</td>
                    <td className={`${tdClass} text-right font-de-mono text-[13px] whitespace-nowrap tabular-nums`}>
                      {formatMoney(entry.amount, entry.currency, locale)}
                    </td>
                    <td className={`${tdClass} whitespace-nowrap text-de-ink-muted`}>
                      {format(parseISO(entry.entryDate.slice(0, 10)), "P", { locale: dateLocale })}
                    </td>
                    <td className={`${tdClass} max-w-[240px] truncate text-de-ink-muted`}>
                      {entry.description || entry.reference || "—"}
                    </td>
                    <td className={`${tdClass} text-right whitespace-nowrap`}>
                      <OrganizationPermissionGuard permission="customers.read">
                        <button
                          type="button"
                          aria-label={t("customers.customerFlows.entries.editAria")}
                          className={iconButtonClass}
                          onClick={() => {
                            setEditingEntry(entry);
                            setDialogOpen(true);
                          }}
                        >
                          <Pencil />
                        </button>
                        <button
                          type="button"
                          aria-label={t("customers.customerFlows.entries.deleteAria")}
                          className={iconButtonClass}
                          onClick={() => setDeleteEntry(entry)}
                        >
                          <Trash2 />
                        </button>
                      </OrganizationPermissionGuard>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="m-0 flex flex-wrap justify-end gap-8 border-t border-de-border px-6 py-3.5">
            {totals.map((total) => (
              <div key={total.label}>
                <dt className="text-xs text-de-ink-muted">{total.label}</dt>
                <dd className="m-0 font-de-mono text-[13px] tabular-nums">{formatMoney(String(total.value), currency, locale)}</dd>
              </div>
            ))}
          </dl>
        </>
      )}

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
        <AlertDialogContent className={dialogClass}>
          <AlertDialogHeader>
            <AlertDialogTitle className={dialogTitleClass}>{t("customers.customerFlows.entries.deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("customers.customerFlows.entries.deleteDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>
              {t("customers.customerFlows.entries.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={deleteMutation.isPending}
              className={buttonClass({ variant: "danger" })}
            >
              {deleteMutation.isPending ? t("customers.customerFlows.entries.deleting") : t("customers.customerFlows.entries.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
