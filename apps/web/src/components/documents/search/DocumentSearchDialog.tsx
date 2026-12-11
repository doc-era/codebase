"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PanelEmpty } from "@/components/de";
import { useCurrentMemberDepartmentsQuery } from "@/hooks/api/organizations/departments/use-current-member-departments.query";
import { cn } from "@/lib/utils";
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
  const t = useTranslations();
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [departmentIds, setDepartmentIds] = useState<string[]>([]);
  const debouncedQuery = useDebounce(searchQuery, 500);

  // Only the user's own departments: the API never shows documents of other
  // departments anyway. The filter is optional, so if this fails it just
  // stays hidden.
  const { data: departmentsData } = useCurrentMemberDepartmentsQuery({
    organizationId,
    enabled: open,
  });
  const departments = departmentsData?.departments ?? [];

  const toggleDepartment = (id: string) => {
    setDepartmentIds((ids) => (ids.includes(id) ? ids.filter((d) => d !== id) : [...ids, id]));
    setCurrentPage(1);
  };

  const { data, isLoading, error, refetch, isRefetching } = useSearchDocumentsQuery({
    organizationId,
    query: debouncedQuery,
    departmentIds: departmentIds.length > 0 ? departmentIds : undefined,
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
      setDepartmentIds([]);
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
          <DialogTitle className={`${dialogTitleClass} text-lg leading-[26px]`}>{t("documents.search.title")}</DialogTitle>
        </DialogHeader>

        <div className="px-6 pt-4">
          <DocumentSearchBar
            onSearchChange={setSearchQuery}
            isSearching={isLoading}
            totalResults={data?.pagination.total}
          />
          {departments.length > 0 && (
            <div role="group" aria-label={t("documents.search.departmentsFilter")} className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs text-de-ink-muted">{t("documents.search.departmentsLabel")}</span>
              {departments.map((department) => {
                const selected = departmentIds.includes(department.id);
                return (
                  <button
                    key={department.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleDepartment(department.id)}
                    className={cn(
                      "inline-flex h-7 items-center rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-de-focus-ring",
                      selected
                        ? "border-de-brand bg-de-brand-soft text-de-brand-ink"
                        : "border-de-border text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink"
                    )}
                  >
                    {department.name}
                  </button>
                );
              })}
              {departmentIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setDepartmentIds([]);
                    setCurrentPage(1);
                  }}
                  className="ml-1 text-xs font-medium text-de-ink-muted underline-offset-2 hover:text-de-ink hover:underline"
                >
                  {t("documents.search.clearFilters")}
                </button>
              )}
            </div>
          )}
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
            <PanelEmpty icon={<Search strokeWidth={1.75} />} title={t("documents.search.promptTitle")}>
              {t("documents.search.promptHint")}
            </PanelEmpty>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
