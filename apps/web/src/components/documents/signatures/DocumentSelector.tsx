"use client";

import { useState, useMemo } from "react";
import { Search, FileText, CheckSquare, Lock, Loader2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button, InlineError } from "@/components/de";
import { inputClass, labelClass } from "@/components/customers/ui";
import { cn } from "@/lib/utils";
import { useSearchDocumentsQuery } from "@/hooks/api/documents/use-search-documents.query";
import { useListDocumentVersionsQuery } from "@/hooks/api/documents/use-list-document-versions.query";
import { BatchDocument } from "@/types/signature";
import { useDebounce } from "@/hooks/use-debounce";

interface DocumentSelectorProps {
  organizationId: string;
  selectedDocuments: BatchDocument[];
  onSelectionChange: (documents: BatchDocument[]) => void;
}

export function DocumentSelector({
  organizationId,
  selectedDocuments,
  onSelectionChange,
}: DocumentSelectorProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedQuery = useDebounce(searchQuery, 500);

  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(
    null
  );
  const [selectedVersionId, setSelectedVersionId] = useState<string>("");
  const [pdfPassword, setPdfPassword] = useState("");

  const {
    data: searchData,
    isLoading: isSearching,
    isError: searchFailed,
    refetch: retrySearch,
    isRefetching: isRetryingSearch,
  } = useSearchDocumentsQuery({
    organizationId,
    query: debouncedQuery,
    page: 1,
    limit: 20,
    enabled: debouncedQuery.length >= 3,
  });

  const {
    data: versionsData,
    isLoading: isLoadingVersions,
    isError: versionsFailed,
    refetch: retryVersions,
    isRefetching: isRetryingVersions,
  } = useListDocumentVersionsQuery({
      organizationId,
      documentId: selectedDocumentId || "",
      enabled: !!selectedDocumentId,
    });

  const selectedDocument = useMemo(() => {
    if (!selectedDocumentId || !searchData) return null;
    return searchData.documents.find((doc) => doc.id === selectedDocumentId);
  }, [selectedDocumentId, searchData]);

  const selectedVersion = useMemo(() => {
    if (!selectedVersionId || !versionsData) return null;
    return versionsData.versions.find((v) => v.id === selectedVersionId);
  }, [selectedVersionId, versionsData]);

  // Filter out already selected documents from search results
  const availableDocuments = useMemo(() => {
    if (!searchData) return [];

    const selectedDocumentIds = new Set(
      selectedDocuments.map((doc) => doc.documentId)
    );

    return searchData.documents.filter(
      (doc) => !selectedDocumentIds.has(doc.id)
    );
  }, [searchData, selectedDocuments]);

  const handleAddDocument = () => {
    if (!selectedDocument || !selectedVersion) {
      return;
    }

    const newDocument: BatchDocument = {
      documentId: selectedDocument.id,
      documentVersionId: selectedVersion.id,
      documentName: selectedDocument.name,
      versionNumber: selectedVersion.versionNumber,
      isPasswordProtected: selectedVersion.isPasswordProtected || false,
      pdfPassword: selectedVersion.isPasswordProtected
        ? pdfPassword
        : undefined,
    };

    onSelectionChange([...selectedDocuments, newDocument]);

    // Reset selection
    setSelectedDocumentId(null);
    setSelectedVersionId("");
    setPdfPassword("");
  };

  const handleRemoveDocument = (documentId: string, versionId: string) => {
    onSelectionChange(
      selectedDocuments.filter(
        (doc) =>
          !(
            doc.documentId === documentId && doc.documentVersionId === versionId
          )
      )
    );
  };

  const isAddButtonDisabled = !selectedDocument || !selectedVersion;

  return (
    <div className="flex flex-col gap-4 font-de-sans text-sm text-de-ink">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="batch-document-search" className={labelClass}>
          Buscar Documentos
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-de-ink-subtle"
            aria-hidden="true"
          />
          <input
            id="batch-document-search"
            placeholder="Digite o nome do documento (mínimo 3 caracteres)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={cn(inputClass, "pl-9")}
          />
        </div>
      </div>

      {/* Search Results */}
      {debouncedQuery.length >= 3 && (
        <div className="flex flex-col gap-2">
          {isSearching && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="size-6 animate-spin text-de-ink-subtle" aria-label="Buscando" />
            </div>
          )}

          {!isSearching && searchFailed && !searchData && (
            <InlineError onRetry={retrySearch} retrying={isRetryingSearch}>
              Não foi possível buscar os documentos.
            </InlineError>
          )}

          {!isSearching && searchData && availableDocuments.length === 0 && (
            <p className="m-0 py-4 text-center text-[13px] text-de-ink-muted">
              {searchData.documents.length === 0
                ? "Nenhum documento encontrado"
                : "Todos os documentos encontrados já foram adicionados"}
            </p>
          )}

          {!isSearching && availableDocuments.length > 0 && (
            <div className="rounded-de-md border border-de-border p-2">
              <ScrollArea className="h-[300px] pr-2">
                <div className="flex flex-col gap-1.5">
                  {availableDocuments.map((doc) => (
                    <button
                      key={doc.id}
                      type="button"
                      aria-pressed={selectedDocumentId === doc.id}
                      onClick={() => {
                        setSelectedDocumentId(doc.id);
                        setSelectedVersionId("");
                        setPdfPassword("");
                      }}
                      className={cn(
                        "w-full rounded-de-md border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-de-focus-ring",
                        selectedDocumentId === doc.id
                          ? "border-de-brand bg-de-brand-soft"
                          : "border-de-border hover:bg-de-surface-hover"
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <FileText className="size-4 shrink-0 text-de-ink-muted" aria-hidden="true" />
                        <span className="font-medium break-words">{doc.name}</span>
                      </span>
                      {doc.folder && (
                        <span className="mt-1 ml-6 block text-xs text-de-ink-subtle">{doc.folder.name}</span>
                      )}
                    </button>
                  ))}
                </div>
              </ScrollArea>
            </div>
          )}
        </div>
      )}

      {/* Version Selection */}
      {selectedDocumentId && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <span className={labelClass}>Selecionar Versão</span>
            {isLoadingVersions && (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="size-5 animate-spin text-de-ink-subtle" aria-label="Carregando versões" />
              </div>
            )}

            {!isLoadingVersions && versionsFailed && !versionsData && (
              <InlineError onRetry={retryVersions} retrying={isRetryingVersions}>
                Não foi possível carregar as versões.
              </InlineError>
            )}

            {!isLoadingVersions && versionsData && (
              <Select
                value={selectedVersionId}
                onValueChange={setSelectedVersionId}
              >
                <SelectTrigger className={inputClass} aria-label="Selecionar versão">
                  <SelectValue placeholder="Selecione uma versão" />
                </SelectTrigger>
                <SelectContent>
                  {versionsData.versions.map((version) => (
                    <SelectItem key={version.id} value={version.id}>
                      <div className="flex items-center gap-2">
                        <span>
                          Versão {version.versionNumber} -{" "}
                          {version.storageFile.originalName}
                        </span>
                        {version.isPasswordProtected && (
                          <Lock className="h-3 w-3" />
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Password Input */}
          {selectedVersion?.isPasswordProtected && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pdfPassword" className={cn(labelClass, "flex items-center gap-2")}>
                <Lock className="size-4" aria-hidden="true" />
                Senha do PDF
              </label>
              <input
                id="pdfPassword"
                type="password"
                className={inputClass}
                placeholder="Digite a senha do PDF"
                value={pdfPassword}
                onChange={(e) => setPdfPassword(e.target.value)}
              />
            </div>
          )}

          <Button
            variant="primary"
            onClick={handleAddDocument}
            disabled={isAddButtonDisabled}
            className="w-full"
          >
            Adicionar Documento
          </Button>
        </div>
      )}

      {/* Selected Documents */}
      {selectedDocuments.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className={labelClass}>Documentos Selecionados ({selectedDocuments.length})</span>
          <div className="rounded-de-md border border-de-border p-2">
            <ScrollArea className="h-[200px] pr-2">
              <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                {selectedDocuments.map((doc) => (
                  <li
                    key={`${doc.documentId}-${doc.documentVersionId}`}
                    className="flex items-center justify-between gap-2 rounded-de-md border border-de-border p-3"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <CheckSquare className="size-4 shrink-0 text-de-brand-ink" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="m-0 font-medium break-words">{doc.documentName}</p>
                        <div className="flex items-center gap-2 text-xs text-de-ink-muted">
                          <span>Versão {doc.versionNumber}</span>
                          {doc.isPasswordProtected && (
                            <span className="flex items-center gap-1">
                              <Lock className="size-3" aria-hidden="true" />
                              Protegido
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        handleRemoveDocument(
                          doc.documentId,
                          doc.documentVersionId
                        )
                      }
                    >
                      Remover
                    </Button>
                  </li>
                ))}
              </ul>
            </ScrollArea>
          </div>
        </div>
      )}

      {selectedDocuments.length === 0 && debouncedQuery.length < 3 && (
        <p className="m-0 py-8 text-center text-[13px] text-de-ink-muted">
          Use a busca para encontrar e selecionar documentos
        </p>
      )}
    </div>
  );
}
