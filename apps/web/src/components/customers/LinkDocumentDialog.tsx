"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button, InlineError } from "@/components/de";
import { dialogClass, dialogTitleClass, inputClass } from "./ui";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLinkDocumentMutation } from "@/hooks/api/customers/use-link-document.mutation";
import { useSearchDocumentsQuery } from "@/hooks/api/documents/use-search-documents.query";
import { Skeleton } from "@/components/ui/skeleton";

interface LinkDocumentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  customerId: string;
}

export function LinkDocumentDialog({
  open,
  onOpenChange,
  organizationId,
  customerId,
}: LinkDocumentDialogProps) {
  const t = useTranslations();
  const [search, setSearch] = useState("");
  const [selectedDocumentId, setSelectedDocumentId] = useState<string>("");

  const { data: documentsData, isLoading, isError, refetch, isRefetching } = useSearchDocumentsQuery({
    organizationId,
    query: search,
    limit: 20,
    enabled: open && search.length >= 3,
  });

  const linkMutation = useLinkDocumentMutation({
    organizationId,
    customerId,
  });

  const documents = documentsData?.documents || [];

  const handleSubmit = () => {
    if (selectedDocumentId) {
      linkMutation.mutate(
        { documentId: selectedDocumentId },
        {
          onSuccess: () => {
            setSelectedDocumentId("");
            setSearch("");
            onOpenChange(false);
          },
        }
      );
    }
  };

  const handleClose = () => {
    if (!linkMutation.isPending) {
      setSelectedDocumentId("");
      setSearch("");
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className={`${dialogClass} sm:max-w-[500px]`}>
        <DialogHeader>
          <DialogTitle className={dialogTitleClass}>{t("customers.linkDialog.title")}</DialogTitle>
          <DialogDescription>
            {t("customers.linkDialog.description")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>{t("customers.linkDialog.search")}</Label>
            <Input
 className={inputClass}
              placeholder={t("customers.linkDialog.searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="max-h-[300px] overflow-y-auto space-y-2">
            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : search.length >= 3 && isError ? (
              <InlineError onRetry={refetch} retrying={isRefetching}>
                {t("customers.linkDialog.searchError")}
              </InlineError>
            ) : search.length >= 3 && documents.length > 0 ? (
              documents.map((doc) => (
                <button
                  type="button"
                  key={doc.id}
                  aria-pressed={selectedDocumentId === doc.id}
                  className="block w-full rounded-de-md border border-de-border p-3 text-left hover:bg-de-surface-hover aria-pressed:border-de-brand aria-pressed:bg-de-brand-soft"
                  onClick={() => setSelectedDocumentId(doc.id)}
                >
                  <p className="font-medium">{doc.name}</p>
                  <p className="text-sm text-de-ink-muted">
                    {doc.latestVersion?.mimeType || "—"}
                  </p>
                </button>
              ))
            ) : (
              <p className="text-sm text-de-ink-muted text-center py-4">
                {search.length > 0 && search.length < 3
                  ? t("customers.linkDialog.minChars")
                  : search.length >= 3
                    ? t("customers.linkDialog.noResults")
                    : t("customers.linkDialog.prompt")}
              </p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={linkMutation.isPending}
          >
            {t("customers.linkDialog.cancel")}
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            disabled={!selectedDocumentId || linkMutation.isPending}
          >
            {linkMutation.isPending && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            {t("customers.linkDialog.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

