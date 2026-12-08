"use client";

import { useState, useMemo } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ArrowRight, ArrowLeft } from "lucide-react";
import { Badge, Button } from "@/components/de";
import { SearchField } from "@/components/customers/ui";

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

const columnTitleClass =
  "m-0 border-b border-de-border bg-de-surface-sunken px-4 py-2.5 text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-muted uppercase";
const itemClass =
  "flex w-full items-center gap-2 rounded-de-md border border-de-border bg-de-surface px-3 py-2.5 text-left transition-colors hover:bg-de-surface-hover focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-de-focus-ring";

export function PermissionSelector({
  availablePermissions,
  selectedPermissionIds,
  onChange,
}: PermissionSelectorProps) {
  const [search, setSearch] = useState("");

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
    <div className="flex flex-col gap-4 font-de-sans text-sm text-de-ink">
      {/* Search and Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <SearchField value={search} onChange={setSearch} label="Buscar permissões" placeholder="Buscar permissões..." />
        <Button size="sm" onClick={selectAll}>
          Selecionar Todas
        </Button>
        <Button size="sm" onClick={deselectAll}>
          Desselecionar Todas
        </Button>
        <span className="ml-auto font-de-mono text-xs text-de-ink-muted">
          {selectedPermissionIds.length} de {availablePermissions.length} permissões selecionadas
        </span>
      </div>

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Available Permissions */}
        <section className="overflow-hidden rounded-de-md border border-de-border">
          <h3 className={columnTitleClass}>Disponíveis ({unselectedPermissions.length})</h3>
          <ScrollArea className="h-[400px]">
            <div className="flex flex-col gap-2 p-3">
              {unselectedPermissions.map((permission) => (
                <button
                  key={permission.id}
                  type="button"
                  className={itemClass}
                  onClick={() => togglePermission(permission.id)}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{permission.name}</span>
                    <span className="block text-xs leading-4 text-de-ink-muted">{permission.description}</span>
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-de-ink-subtle" aria-hidden="true" />
                </button>
              ))}
              {unselectedPermissions.length === 0 && (
                <p className="m-0 py-8 text-center text-[13px] text-de-ink-muted">Nenhuma permissão disponível</p>
              )}
            </div>
          </ScrollArea>
        </section>

        {/* Selected Permissions */}
        <section className="overflow-hidden rounded-de-md border border-de-border">
          <h3 className={columnTitleClass}>Selecionadas ({selectedPermissions.length})</h3>
          <ScrollArea className="h-[400px]">
            <div className="flex flex-col gap-2 p-3">
              {selectedPermissions.map((permission) => (
                <button
                  key={permission.id}
                  type="button"
                  className={itemClass}
                  onClick={() => togglePermission(permission.id)}
                >
                  <ArrowLeft className="size-4 shrink-0 text-de-ink-subtle" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{permission.name}</span>
                    <span className="block text-xs leading-4 text-de-ink-muted">{permission.description}</span>
                  </span>
                  <Badge dot={false}>{permission.resource}</Badge>
                </button>
              ))}
              {selectedPermissions.length === 0 && (
                <p className="m-0 py-8 text-center text-[13px] text-de-ink-muted">Nenhuma permissão selecionada</p>
              )}
            </div>
          </ScrollArea>
        </section>
      </div>
    </div>
  );
}
