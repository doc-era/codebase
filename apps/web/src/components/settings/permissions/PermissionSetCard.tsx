"use client";

import { MoreVertical, Shield, Users } from "lucide-react";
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
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type Permission = {
  id: string;
  name: string;
  description: string;
  resource: string;
  action: string;
};

type PermissionSet = {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  permissions: Permission[];
  memberCount: number;
};

type PermissionSetCardProps = {
  permissionSet: PermissionSet;
  onEdit: () => void;
  onDelete: () => void;
};

const DEFAULT_SETS = ["Owner", "Admin", "Member"];

export function PermissionSetCard({
  permissionSet,
  onEdit,
  onDelete,
}: PermissionSetCardProps) {
  const isDefaultSet = DEFAULT_SETS.includes(permissionSet.name);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              {permissionSet.name}
              {isDefaultSet && <Badge variant="secondary">Default</Badge>}
            </CardTitle>
            <CardDescription>{permissionSet.description}</CardDescription>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onEdit}>Editar</DropdownMenuItem>
              {!isDefaultSet && (
                <DropdownMenuItem
                  onClick={onDelete}
                  className="text-destructive"
                >
                  Deletar
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          <div className="flex items-center text-sm">
            <Shield className="mr-2 h-4 w-4 text-muted-foreground" />
            <span>
              {permissionSet.permissions.length} permission
              {permissionSet.permissions.length !== 1 ? "s" : ""}
            </span>
          </div>
          <div className="flex items-center text-sm">
            <Users className="mr-2 h-4 w-4 text-muted-foreground" />
            <span>
              {permissionSet.memberCount} member
              {permissionSet.memberCount !== 1 ? "s" : ""}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
