"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DocumentSearchBar } from "./DocumentSearchBar";
import { DocumentSearchResults } from "./DocumentSearchResults";
import { useSearchDocumentsQuery } from "@/hooks/api/documents/use-search-documents.query";
import { useDebounce } from "@/hooks/use-debounce";

interface DocumentSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
}

export function DocumentSearchDialog({
  open,
  onOpenChange,
  organizationId,
}: DocumentSearchDialogProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const debouncedQuery = useDebounce(searchQuery, 500);

  const { data, isLoading, error } = useSearchDocumentsQuery({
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
    // Navigate to document details
    router.push(
      `/dashboard/${organizationId}/documents?itemId=${documentId}&itemType=document`
    );
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col gap-0 p-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b">
          <DialogTitle>Buscar Documentos</DialogTitle>
        </DialogHeader>

        <div className="px-6 pt-4">
          <DocumentSearchBar
            onSearchChange={setSearchQuery}
            isSearching={isLoading}
            totalResults={data?.pagination.total}
          />
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {debouncedQuery && debouncedQuery.length >= 3 ? (
            <DocumentSearchResults
              data={data}
              isLoading={isLoading}
              error={error}
              onDocumentClick={handleDocumentClick}
              onPageChange={handlePageChange}
              currentPage={currentPage}
            />
          ) : (
            <div className="text-center py-12">
              <p className="text-sm text-muted-foreground">
                Digite um termo de busca para começar
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
