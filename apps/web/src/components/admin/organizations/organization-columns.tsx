"use client";

import { ColumnDef } from "@tanstack/react-table";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ArrowUpDown, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";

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
    <div className="flex items-center gap-2">
      <span className="font-mono text-sm text-muted-foreground">
        {id.slice(0, 8)}...
      </span>
      <Button
        variant="ghost"
        size="sm"
        onClick={handleCopy}
        className="h-6 w-6 p-0"
      >
        {copied ? (
          <Check className="h-3 w-3 text-green-600" />
        ) : (
          <Copy className="h-3 w-3" />
        )}
      </Button>
    </div>
  );
}

export const createOrganizationColumns = (): ColumnDef<Organization>[] => [
  {
    accessorKey: "id",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          className="-ml-4"
        >
          ID
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      return <IdCell id={row.original.id} />;
    },
    sortingFn: "text",
  },
  {
    accessorKey: "name",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          className="-ml-4"
        >
          Nome
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      return <div className="font-medium">{row.original.name}</div>;
    },
    sortingFn: "text",
  },
  {
    accessorKey: "isActive",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          className="-ml-4"
        >
          Status
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      const isActive = row.original.isActive;
      return (
        <Badge
          variant={isActive ? "default" : "secondary"}
          className={
            isActive
              ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
              : ""
          }
        >
          {isActive ? "Ativo" : "Inativo"}
        </Badge>
      );
    },
  },
  {
    accessorKey: "memberCount",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          className="-ml-4"
        >
          Membros
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      return <div className="text-center">{row.original.memberCount}</div>;
    },
  },
  {
    accessorKey: "subscription",
    header: "Assinatura",
    cell: ({ row }) => {
      const subscription = row.original.subscription;

      if (!subscription) {
        return (
          <Badge variant="outline" className="text-muted-foreground">
            Sem assinatura
          </Badge>
        );
      }

      const getStatusVariant = (status: string) => {
        switch (status.toLowerCase()) {
          case "active":
            return "default";
          case "trialing":
            return "secondary";
          case "past_due":
          case "unpaid":
            return "destructive";
          default:
            return "outline";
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

      return (
        <div className="space-y-1">
          <div className="text-sm font-medium">
            {subscription.product?.name || "Produto não encontrado"}
          </div>
          <Badge variant={getStatusVariant(subscription.status)}>
            {getStatusText(subscription.status)}
          </Badge>
        </div>
      );
    },
    enableSorting: false,
  },
  {
    accessorKey: "createdAt",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          className="-ml-4"
        >
          Criado em
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      return (
        <div className="text-muted-foreground">
          {format(new Date(row.original.createdAt), "dd/MM/yyyy", {
            locale: ptBR,
          })}
        </div>
      );
    },
  },
];
