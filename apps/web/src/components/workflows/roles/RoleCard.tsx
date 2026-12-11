"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/de";
import { iconButtonClass } from "@/components/customers/ui";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { OrganizationRole } from "@/types/approval-workflows";
import { MoreHorizontal, Edit, Trash2, Users } from "lucide-react";
import { EditRoleDialog } from "./EditRoleDialog";
import { DeleteRoleDialog } from "./DeleteRoleDialog";
import { MembersWithRoleSheet } from "./MembersWithRoleSheet";

interface RoleCardProps {
  role: OrganizationRole;
  orgId: string;
}

export function RoleCard({ role, orgId }: RoleCardProps) {
  const t = useTranslations();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);

  const membersCount = role.membersCount || 0;

  return (
    <>
      <li className="flex items-start gap-3 border-t border-de-border px-4 py-3 first:border-t-0">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium break-words">{role.name}</span>
            {!role.isActive && <Badge>{t("workflows.roles.card.inactive")}</Badge>}
          </div>
          {role.description && (
            <p className="m-0 line-clamp-2 text-[13px] leading-[18px] text-de-ink-muted">{role.description}</p>
          )}
          <p className="m-0 mt-0.5 inline-flex items-center gap-1.5 text-xs leading-4 text-de-ink-subtle">
            <Users className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            {t("workflows.roles.card.members", { count: membersCount })}
          </p>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label={t("workflows.roles.card.actions", { name: role.name })} className={iconButtonClass}>
              <MoreHorizontal />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48 font-de-sans">
            <DropdownMenuItem onClick={() => setMembersOpen(true)}>
              <Users className="mr-2 size-4" />
              {t("workflows.roles.card.viewMembers")}
            </DropdownMenuItem>

            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setEditOpen(true)}>
              <Edit className="mr-2 size-4" />
              {t("workflows.roles.card.edit")}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setDeleteOpen(true)} className="text-de-danger focus:text-de-danger">
              <Trash2 className="mr-2 size-4" />
              {t("workflows.roles.card.delete")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </li>

      <EditRoleDialog
        role={role}
        orgId={orgId}
        open={editOpen}
        onOpenChange={setEditOpen}
      />

      <DeleteRoleDialog
        role={role}
        orgId={orgId}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
      />

      <MembersWithRoleSheet
        role={role}
        orgId={orgId}
        open={membersOpen}
        onOpenChange={setMembersOpen}
      />
    </>
  );
}
