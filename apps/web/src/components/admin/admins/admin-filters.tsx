"use client";

import { X } from "lucide-react";
import { iconButtonClass, NativeSelect, SearchField } from "@/components/customers/ui";

type StatusFilter = "all" | "active" | "inactive";

interface AdminFiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  statusFilter: StatusFilter;
  onStatusFilterChange: (value: StatusFilter) => void;
  onClearFilters: () => void;
}

export function AdminFilters({
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  onClearFilters,
}: AdminFiltersProps) {
  const hasFilters = search || statusFilter !== "all";

  return (
    <>
      <SearchField
        value={search}
        onChange={onSearchChange}
        label="Buscar administradores"
        placeholder="Buscar por nome ou email..."
      />
      <NativeSelect
        aria-label="Filtrar por status"
        value={statusFilter}
        onChange={(e) => onStatusFilterChange(e.target.value as StatusFilter)}
      >
        <option value="all">Status: todos</option>
        <option value="active">Ativos</option>
        <option value="inactive">Inativos</option>
      </NativeSelect>
      {hasFilters && (
        <button type="button" onClick={onClearFilters} aria-label="Limpar filtros" className={iconButtonClass}>
          <X />
        </button>
      )}
    </>
  );
}
