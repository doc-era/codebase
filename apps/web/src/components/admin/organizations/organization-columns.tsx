"use client";

import { ColumnDef } from "@tanstack/react-table";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Copy, Check } from "lucide-react";
import { useState } from "react";
import { Badge, type BadgeTone } from "@/components/de";
import { ActiveBadge, iconButtonClass, SortHeader } from "@/components/customers/ui";

type Organization = {
  id: string;
  name: string;
  isActive: boolean;
  memberCount: number;
  subscription?: {
    id: string;
    status: string;
    product?: {
      id: string;
      name: string;
    };
  };
  createdAt: string;
  updatedAt: string;
};

// Component for the ID cell with copy functionality
function IdCell({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex items-center gap-1">
      <span className="font-de-mono text-[13px] text-de-ink-muted">{id.slice(0, 8)}...</span>
      <button type="button" aria-label="Copiar ID" onClick={handleCopy} className={iconButtonClass}>
        {copied ? <Check className="text-de-success" /> : <Copy />}
      </button>
    </div>
  );
}

const sortable = (label: string): ColumnDef<Organization>["header"] =>
  function Header({ column }) {
    return (
      <SortHeader
        label={label}
        sorted={column.getIsSorted()}
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      />
    );
  };

const getStatusTone = (status: string): BadgeTone => {
  switch (status.toLowerCase()) {
    case "active":
      return "success";
    case "trialing":
      return "info";
    case "past_due":
    case "unpaid":
      return "danger";
    default:
      return "neutral";
  }
};

const getStatusText = (status: string) => {
  switch (status.toLowerCase()) {
    case "active":
      return "Ativa";
    case "trialing":
      return "Teste";
    case "past_due":
      return "Vencida";
    case "unpaid":
      return "Não paga";
    default:
      return status;
  }
};

export const createOrganizationColumns = (): ColumnDef<Organization>[] => [
  {
    accessorKey: "id",
    header: sortable("ID"),
    cell: ({ row }) => <IdCell id={row.original.id} />,
    sortingFn: "text",
  },
  {
    accessorKey: "name",
    header: sortable("Nome"),
    cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    sortingFn: "text",
  },
  {
    accessorKey: "isActive",
    header: sortable("Status"),
    cell: ({ row }) => <ActiveBadge active={row.original.isActive} />,
  },
  {
    accessorKey: "memberCount",
    header: sortable("Membros"),
    cell: ({ row }) => <span className="font-de-mono tabular-nums">{row.original.memberCount}</span>,
  },
  {
    accessorKey: "subscription",
    header: "Assinatura",
    cell: ({ row }) => {
      const subscription = row.original.subscription;

      if (!subscription) {
        return <Badge dot={false}>Sem assinatura</Badge>;
      }

      return (
        <div className="flex flex-col items-start gap-1">
          <span className="text-[13px] font-medium">
            {subscription.product?.name || "Produto não encontrado"}
          </span>
          <Badge tone={getStatusTone(subscription.status)}>{getStatusText(subscription.status)}</Badge>
        </div>
      );
    },
    enableSorting: false,
  },
  {
    accessorKey: "createdAt",
    header: sortable("Criado em"),
    cell: ({ row }) => (
      <span className="text-de-ink-muted">
        {format(new Date(row.original.createdAt), "dd/MM/yyyy", {
          locale: ptBR,
        })}
      </span>
    ),
  },
];
