"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { OrganizationRole } from "@/types/approval-workflows";
import { MoreVertical, Edit, Trash2, Users } from "lucide-react";
import { EditRoleDialog } from "./EditRoleDialog";
import { DeleteRoleDialog } from "./DeleteRoleDialog";
import { MembersWithRoleSheet } from "./MembersWithRoleSheet";

interface RoleCardProps {
  role: OrganizationRole;
  orgId: string;
}

export function RoleCard({ role, orgId }: RoleCardProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);

  const membersCount = role.membersCount || 0;

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between">
            <div className="space-y-1 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <CardTitle className="text-lg">{role.name}</CardTitle>

                {!role.isActive && (
                  <Badge variant="outline" className="text-xs">
                    Inativo
                  </Badge>
                )}
              </div>
              {role.description && (
                <CardDescription className="line-clamp-2">
                  {role.description}
                </CardDescription>
              )}
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setMembersOpen(true)}>
                  <Users className="mr-2 h-4 w-4" />
                  Ver Membros
                </DropdownMenuItem>

                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setEditOpen(true)}>
                  <Edit className="mr-2 h-4 w-4" />
                  Editar
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setDeleteOpen(true)}
                  className="text-destructive"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Excluir
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardHeader>

        <CardContent>
          <div className="flex items-center text-sm text-muted-foreground">
            <Users className="mr-2 h-4 w-4" />
            {membersCount} {membersCount === 1 ? "membro" : "membros"}
          </div>
        </CardContent>
      </Card>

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
