"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { iconButtonClass, NativeSelect, SearchField } from "./ui";

type StatusFilter = "all" | "active" | "inactive";

interface CustomerFiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  statusFilter: StatusFilter;
  onStatusFilterChange: (value: StatusFilter) => void;
  onClearFilters: () => void;
}

export function CustomerFilters({
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  onClearFilters,
}: CustomerFiltersProps) {
  const t = useTranslations();
  const hasFilters = search || statusFilter !== "all";

  return (
    <>
      <SearchField
        value={search}
        onChange={onSearchChange}
        label={t("customers.filters.searchLabel")}
        placeholder={t("customers.filters.searchPlaceholder")}
      />
      <NativeSelect
        aria-label={t("customers.filters.statusAria")}
        value={statusFilter}
        onChange={(e) => onStatusFilterChange(e.target.value as StatusFilter)}
      >
        <option value="all">{t("customers.filters.statusAll")}</option>
        <option value="active">{t("customers.filters.active")}</option>
        <option value="inactive">{t("customers.filters.inactive")}</option>
      </NativeSelect>
      {hasFilters && (
        <button type="button" onClick={onClearFilters} aria-label={t("customers.filters.clear")} className={iconButtonClass}>
          <X />
        </button>
      )}
    </>
  );
}
