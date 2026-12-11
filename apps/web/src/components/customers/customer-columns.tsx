"use client";

import { ColumnDef } from "@tanstack/react-table";
import type { Translate } from "@/i18n/translate";
import { LocalizedDate } from "@/components/i18n/LocalizedDate";
import { Eye, MoreHorizontal, Trash2 } from "lucide-react";
import { Avatar } from "@/components/de";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Customer } from "@/hooks/api/customers/use-customers-list.query";
import { ActiveBadge, iconButtonClass, initialsOf, linkClass, SortHeader } from "./ui";

type ColumnConfig = {
  onViewDetails: (customer: Customer) => void;
  onDelete?: (customer: Customer) => void;
  canDelete: boolean;
};

const sortable = (label: string): ColumnDef<Customer>["header"] =>
  function Header({ column }) {
    return (
      <SortHeader
        label={label}
        sorted={column.getIsSorted()}
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      />
    );
  };

const dash = <span className="text-de-ink-subtle">—</span>;

export const createCustomerColumns = (
  t: Translate,
  config: ColumnConfig
): ColumnDef<Customer>[] => [
  {
    accessorKey: "name",
    header: sortable(t("customers.columns.name")),
    cell: ({ row }) => (
      <div className="flex min-w-[220px] items-center gap-3">
        <Avatar initials={initialsOf(row.original.name)} />
        <div className="min-w-0">
          <button type="button" onClick={() => config.onViewDetails(row.original)} className={`${linkClass} text-left`}>
            {row.original.name}
          </button>
          {row.original.document && (
            <p className="m-0 text-xs leading-4 text-de-ink-subtle">{row.original.document}</p>
          )}
        </div>
      </div>
    ),
    sortingFn: "text",
  },
  {
    accessorKey: "email",
    header: sortable(t("customers.columns.email")),
    cell: ({ row }) => <span className="text-de-ink-muted">{row.original.email || dash}</span>,
  },
  {
    accessorKey: "phone",
    header: t("customers.columns.phone"),
    cell: ({ row }) => (
      <span className="font-de-mono text-[13px] whitespace-nowrap text-de-ink-muted">{row.original.phone || dash}</span>
    ),
    enableSorting: false,
  },
  {
    accessorKey: "isActive",
    header: sortable(t("customers.columns.status")),
    cell: ({ row }) => <ActiveBadge active={row.original.isActive} />,
  },
  {
    accessorKey: "createdAt",
    header: sortable(t("customers.columns.createdAt")),
    cell: ({ row }) => (
      <span className="text-de-ink-muted"><LocalizedDate value={row.original.createdAt} /></span>
    ),
  },
  {
    id: "actions",
    header: () => <span className="sr-only">{t("customers.columns.actions")}</span>,
    cell: ({ row }) => {
      const customer = row.original;
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label={t("customers.columns.actionsOf", { name: customer.name })} className={iconButtonClass}>
              <MoreHorizontal />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48 font-de-sans">
            <DropdownMenuItem onClick={() => config.onViewDetails(customer)}>
              <Eye className="mr-2 size-4" />
              {t("customers.columns.view")}
            </DropdownMenuItem>
            {config.canDelete && config.onDelete && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-de-danger focus:text-de-danger"
                  onClick={() => config.onDelete?.(customer)}
                >
                  <Trash2 className="mr-2 size-4" />
                  {t("customers.columns.delete")}
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
    enableSorting: false,
  },
];
