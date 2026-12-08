"use client";

import { X } from "lucide-react";
import { iconButtonClass, NativeSelect, SearchField } from "@/components/customers/ui";

interface OrganizationFiltersProps {
  search: string;
  onSearchChange: (search: string) => void;
  statusFilter: "all" | "active" | "inactive";
  onStatusFilterChange: (status: "all" | "active" | "inactive") => void;
  onClearFilters: () => void;
}

export function OrganizationFilters({
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  onClearFilters,
}: OrganizationFiltersProps) {
  const hasActiveFilters = search || statusFilter !== "all";

  return (
    <>
      <SearchField
        value={search}
        onChange={onSearchChange}
        label="Buscar organizações"
        placeholder="Buscar organizações..."
      />
      <NativeSelect
        aria-label="Filtrar por status"
        value={statusFilter}
        onChange={(e) => onStatusFilterChange(e.target.value as "all" | "active" | "inactive")}
      >
        <option value="all">Todos os status</option>
        <option value="active">Ativo</option>
        <option value="inactive">Inativo</option>
      </NativeSelect>
      {hasActiveFilters && (
        <button type="button" onClick={onClearFilters} aria-label="Limpar filtros" className={iconButtonClass}>
          <X />
        </button>
      )}
    </>
  );
}
