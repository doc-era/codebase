"use client";

import { useState, useEffect } from "react";
import { Search, X, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useDebounce } from "@/hooks/use-debounce";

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
  placeholder = "Buscar documentos...",
}: DocumentSearchBarProps) {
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
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="text"
          placeholder={placeholder}
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          className="pl-9 pr-20"
          autoFocus
        />
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-2">
          {isSearching && (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          )}
          {searchInput && (
            <Button
              aria-label="Limpar busca"
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={handleClear}
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {debouncedSearch &&
        debouncedSearch.length >= 3 &&
        totalResults !== undefined && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Badge variant="secondary" className="font-normal">
              {totalResults} {totalResults === 1 ? "resultado" : "resultados"}
            </Badge>
          </div>
        )}

      {searchInput && searchInput.length > 0 && searchInput.length < 3 && (
        <p className="text-sm text-muted-foreground">
          Digite pelo menos 3 caracteres para buscar
        </p>
      )}
    </div>
  );
}
