"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PanelEmpty } from "@/components/de";
import { useSearchDocumentsQuery } from "@/hooks/api/documents/use-search-documents.query";
import { useDebounce } from "@/hooks/use-debounce";
import { DocumentSearchBar } from "./DocumentSearchBar";
import { DocumentSearchResults } from "./DocumentSearchResults";
import { dialogClass, dialogTitleClass } from "../ui";

interface DocumentSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
}

export function DocumentSearchDialog({ open, onOpenChange, organizationId }: DocumentSearchDialogProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const debouncedQuery = useDebounce(searchQuery, 500);

  const { data, isLoading, error, refetch, isRefetching } = useSearchDocumentsQuery({
    organizationId,
    query: debouncedQuery,
    page: currentPage,
    limit: 10,
    enabled: open && debouncedQuery.length >= 3,
  });

  // Reset page when search query changes
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedQuery]);

  // Reset search when dialog closes
  useEffect(() => {
    if (!open) {
      setSearchQuery("");
      setCurrentPage(1);
    }
  }, [open]);

  const handleDocumentClick = (documentId: string) => {
    onOpenChange(false);
    router.push(`/dashboard/${organizationId}/documents?itemId=${documentId}&itemType=document`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`${dialogClass} flex max-h-[85vh] flex-col gap-0 p-0 sm:max-w-2xl`}>
        <DialogHeader className="border-b border-de-border px-6 pt-5 pb-4">
          <DialogTitle className={`${dialogTitleClass} text-lg leading-[26px]`}>Buscar documentos</DialogTitle>
        </DialogHeader>

        <div className="px-6 pt-4">
          <DocumentSearchBar
            onSearchChange={setSearchQuery}
            isSearching={isLoading}
            totalResults={data?.pagination.total}
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          {debouncedQuery && debouncedQuery.length >= 3 ? (
            <DocumentSearchResults
              data={data}
              isLoading={isLoading}
              error={error}
              onRetry={() => refetch()}
              retrying={isRefetching}
              onDocumentClick={handleDocumentClick}
              onPageChange={setCurrentPage}
              currentPage={currentPage}
            />
          ) : (
            <PanelEmpty icon={<Search strokeWidth={1.75} />} title="Busque pelo nome ou conteúdo">
              Digite um termo de busca para começar.
            </PanelEmpty>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
