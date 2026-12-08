"use client";

import { ColumnDef } from "@tanstack/react-table";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Eye, KeyRound, MoreHorizontal, Trash2 } from "lucide-react";
import { Avatar } from "@/components/de";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ActiveBadge, iconButtonClass, initialsOf, SortHeader } from "@/components/customers/ui";

type Admin = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
};

type ColumnConfig = {
  onViewDetails: (admin: Admin) => void;
  onChangePassword?: (admin: Admin) => void;
  onDelete?: (admin: Admin) => void;
  canEdit: boolean;
  canDelete: boolean;
};

const sortable = (label: string): ColumnDef<Admin>["header"] =>
  function Header({ column }) {
    return (
      <SortHeader
        label={label}
        sorted={column.getIsSorted()}
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      />
    );
  };

export const createAdminColumns = (
  config: ColumnConfig
): ColumnDef<Admin>[] => [
  {
    accessorKey: "name",
    header: sortable("Nome"),
    cell: ({ row }) => {
      const admin = row.original;
      const name = `${admin.firstName} ${admin.lastName}`;
      return (
        <div className="flex min-w-[200px] items-center gap-3">
          <Avatar initials={initialsOf(name)} />
          <span className="font-medium">{name}</span>
        </div>
      );
    },
    sortingFn: "text",
  },
  {
    accessorKey: "email",
    header: sortable("E-mail"),
    cell: ({ row }) => <span className="text-de-ink-muted">{row.original.email}</span>,
  },
  {
    accessorKey: "isActive",
    header: sortable("Status"),
    cell: ({ row }) => <ActiveBadge active={row.original.isActive} />,
  },
  {
    accessorKey: "createdAt",
    header: sortable("Criado em"),
    cell: ({ row }) => (
      <span className="text-de-ink-muted">
        {format(new Date(row.original.createdAt), "dd/MM/yyyy", { locale: ptBR })}
      </span>
    ),
  },
  {
    id: "actions",
    header: () => <span className="sr-only">Ações</span>,
    cell: ({ row }) => {
      const admin = row.original;

      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`Ações de ${admin.firstName} ${admin.lastName}`}
              className={iconButtonClass}
            >
              <MoreHorizontal />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48 font-de-sans">
            <DropdownMenuItem onClick={() => config.onViewDetails(admin)}>
              <Eye className="mr-2 size-4" />
              Ver detalhes
            </DropdownMenuItem>
            {config.canEdit && config.onChangePassword && (
              <DropdownMenuItem onClick={() => config.onChangePassword?.(admin)}>
                <KeyRound className="mr-2 size-4" />
                Alterar senha
              </DropdownMenuItem>
            )}
            {config.canDelete && config.onDelete && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => config.onDelete?.(admin)}
                  className="text-de-danger focus:text-de-danger"
                >
                  <Trash2 className="mr-2 size-4" />
                  Excluir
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
