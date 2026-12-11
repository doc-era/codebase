"use client";

import { useState, useEffect } from "react";
import { Loader2, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/de";
import { useDebounce } from "@/hooks/use-debounce";
import { cn } from "@/lib/utils";
import { iconButtonClass, inputClass } from "../ui";

interface DocumentSearchBarProps {
  onSearchChange: (query: string) => void;
  isSearching?: boolean;
  totalResults?: number;
  placeholder?: string;
}

export function DocumentSearchBar({
  onSearchChange,
  isSearching = false,
  totalResults,
  placeholder,
}: DocumentSearchBarProps) {
  const t = useTranslations();
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebounce(searchInput, 500);

  // Trigger search when debounced value changes
  useEffect(() => {
    onSearchChange(debouncedSearch);
  }, [debouncedSearch, onSearchChange]);

  const handleClear = () => {
    setSearchInput("");
    onSearchChange("");
  };

  return (
    <div className="flex flex-col gap-2">
      <label className="relative flex items-center">
        <span className="sr-only">{t("documents.search.title")}</span>
        <Search className="pointer-events-none absolute left-3 size-4 text-de-ink-subtle" strokeWidth={1.75} aria-hidden="true" />
        <input
          type="text"
          placeholder={placeholder ?? t("documents.search.placeholder")}
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          className={cn(inputClass, "h-10 pr-20 pl-9")}
          autoFocus
        />
        <span className="absolute right-1.5 flex items-center gap-1">
          {isSearching && <Loader2 className="size-4 animate-spin text-de-ink-subtle" aria-label={t("documents.search.searching")} />}
          {searchInput && (
            <button type="button" aria-label={t("documents.search.clear")} className={iconButtonClass} onClick={handleClear}>
              <X strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
        </span>
      </label>

      {debouncedSearch && debouncedSearch.length >= 3 && totalResults !== undefined && (
        <div className="flex items-center gap-2" aria-live="polite">
          <Badge tone="neutral" dot={false}>
            {t("documents.search.resultsCount", { count: totalResults })}
          </Badge>
        </div>
      )}

      {searchInput && searchInput.length > 0 && searchInput.length < 3 && (
        <p className="m-0 text-[13px] text-de-ink-muted">{t("documents.search.minChars")}</p>
      )}
    </div>
  );
}
