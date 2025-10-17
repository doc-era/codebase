"use client";

import { useState, useMemo } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Search, ArrowRight, ArrowLeft } from "lucide-react";

type Permission = {
  id: string;
  name: string;
  description: string;
  resource: string;
  action: string;
};

interface PermissionSelectorProps {
  availablePermissions: Permission[];
  selectedPermissionIds: string[];
  onChange: (selectedIds: string[]) => void;
}

export function PermissionSelector({
  availablePermissions,
  selectedPermissionIds,
  onChange,
}: PermissionSelectorProps) {
  const [search, setSearch] = useState("");

  // Group permissions by resource
  const groupedPermissions = useMemo(() => {
    const groups: Record<string, Permission[]> = {};
    availablePermissions.forEach((permission) => {
      if (!groups[permission.resource]) {
        groups[permission.resource] = [];
      }
      groups[permission.resource].push(permission);
    });
    return groups;
  }, [availablePermissions]);

  // Filter permissions based on search
  const filteredPermissions = useMemo(() => {
    if (!search) return availablePermissions;
    const lowerSearch = search.toLowerCase();
    return availablePermissions.filter(
      (p) =>
        p.name.toLowerCase().includes(lowerSearch) ||
        p.description.toLowerCase().includes(lowerSearch) ||
        p.resource.toLowerCase().includes(lowerSearch)
    );
  }, [availablePermissions, search]);

  const selectedPermissions = availablePermissions.filter((p) =>
    selectedPermissionIds.includes(p.id)
  );

  const unselectedPermissions = filteredPermissions.filter(
    (p) => !selectedPermissionIds.includes(p.id)
  );

  const togglePermission = (permissionId: string) => {
    if (selectedPermissionIds.includes(permissionId)) {
      onChange(selectedPermissionIds.filter((id) => id !== permissionId));
    } else {
      onChange([...selectedPermissionIds, permissionId]);
    }
  };

  const selectAll = () => {
    onChange(availablePermissions.map((p) => p.id));
  };

  const deselectAll = () => {
    onChange([]);
  };

  return (
    <div className="space-y-4">
      {/* Search and Actions */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar permissões..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
        <Button variant="outline" size="sm" onClick={selectAll}>
          Selecionar Todas
        </Button>
        <Button variant="outline" size="sm" onClick={deselectAll}>
          Desselecionar Todas
        </Button>
      </div>

      {/* Counter */}
      <div className="text-sm text-muted-foreground">
        {selectedPermissionIds.length} de {availablePermissions.length}{" "}
        permissões selecionadas
      </div>

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Available Permissions */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Disponíveis ({unselectedPermissions.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[400px] pr-4">
              <div className="space-y-2">
                {unselectedPermissions.map((permission) => (
                  <Button
                    key={permission.id}
                    variant="outline"
                    className="w-full justify-between h-auto py-3"
                    onClick={() => togglePermission(permission.id)}
                  >
                    <div className="text-left flex-1">
                      <div className="font-medium">{permission.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {permission.description}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 ml-2" />
                  </Button>
                ))}
                {unselectedPermissions.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    Nenhuma permissão disponível
                  </div>
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Selected Permissions */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Selecionadas ({selectedPermissions.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[400px] pr-4">
              <div className="space-y-2">
                {selectedPermissions.map((permission) => (
                  <Button
                    key={permission.id}
                    variant="secondary"
                    className="w-full justify-between h-auto py-3"
                    onClick={() => togglePermission(permission.id)}
                  >
                    <ArrowLeft className="h-4 w-4 mr-2" />
                    <div className="text-left flex-1">
                      <div className="font-medium">{permission.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {permission.description}
                      </div>
                    </div>
                    <Badge variant="outline">{permission.resource}</Badge>
                  </Button>
                ))}
                {selectedPermissions.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    Nenhuma permissão selecionada
                  </div>
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
