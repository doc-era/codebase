"use client";

import { useState, useMemo } from "react";
import { Search, FileText, CheckSquare, Lock, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PanelError } from "@/components/de";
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
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Buscar Documentos</Label>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Digite o nome do documento (mínimo 3 caracteres)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {/* Search Results */}
      {debouncedQuery.length >= 3 && (
        <div className="space-y-2">
          {isSearching && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          )}

          {!isSearching && searchFailed && !searchData && (
            <PanelError
              title="Não foi possível buscar os documentos"
              onRetry={retrySearch}
              retrying={isRetryingSearch}
              className="py-6"
            />
          )}

          {!isSearching && searchData && availableDocuments.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">
              {searchData.documents.length === 0
                ? "Nenhum documento encontrado"
                : "Todos os documentos encontrados já foram adicionados"}
            </p>
          )}

          {!isSearching && availableDocuments.length > 0 && (
            <Card>
              <CardContent className="p-4">
                <ScrollArea className="h-[300px] pr-4">
                  <div className="space-y-2">
                    {availableDocuments.map((doc) => (
                      <button
                        key={doc.id}
                        onClick={() => {
                          setSelectedDocumentId(doc.id);
                          setSelectedVersionId("");
                          setPdfPassword("");
                        }}
                        className={`w-full text-left p-3 rounded-md border transition-colors ${
                          selectedDocumentId === doc.id
                            ? "border-primary bg-primary/5"
                            : "border-border hover:border-primary/50"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4" />
                          <span className="font-medium">{doc.name}</span>
                        </div>
                        {doc.folder && (
                          <p className="text-xs text-muted-foreground mt-1 ml-6">
                            {doc.folder.name}
                          </p>
                        )}
                      </button>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Version Selection */}
      {selectedDocumentId && (
        <div className="space-y-3">
          <div className="space-y-2">
            <Label>Selecionar Versão</Label>
            {isLoadingVersions && (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            )}

            {!isLoadingVersions && versionsFailed && !versionsData && (
              <PanelError
                title="Não foi possível carregar as versões"
                onRetry={retryVersions}
                retrying={isRetryingVersions}
                className="py-6"
              />
            )}

            {!isLoadingVersions && versionsData && (
              <Select
                value={selectedVersionId}
                onValueChange={setSelectedVersionId}
              >
                <SelectTrigger>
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
            <div className="space-y-2">
              <Label htmlFor="pdfPassword">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4" />
                  Senha do PDF
                </div>
              </Label>
              <Input
                id="pdfPassword"
                type="password"
                placeholder="Digite a senha do PDF"
                value={pdfPassword}
                onChange={(e) => setPdfPassword(e.target.value)}
              />
            </div>
          )}

          <Button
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
        <div className="space-y-2">
          <Label>Documentos Selecionados ({selectedDocuments.length})</Label>
          <Card>
            <CardContent className="p-4">
              <ScrollArea className="h-[200px] pr-4">
                <div className="space-y-2">
                  {selectedDocuments.map((doc) => (
                    <div
                      key={`${doc.documentId}-${doc.documentVersionId}`}
                      className="flex items-center justify-between p-3 border rounded-md"
                    >
                      <div className="flex items-center gap-2 flex-1">
                        <CheckSquare className="h-4 w-4 text-primary" />
                        <div>
                          <p className="font-medium text-sm">
                            {doc.documentName}
                          </p>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span>Versão {doc.versionNumber}</span>
                            {doc.isPasswordProtected && (
                              <div className="flex items-center gap-1">
                                <Lock className="h-3 w-3" />
                                <span>Protegido</span>
                              </div>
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
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      )}

      {selectedDocuments.length === 0 && debouncedQuery.length < 3 && (
        <p className="text-sm text-muted-foreground text-center py-8">
          Use a busca para encontrar e selecionar documentos
        </p>
      )}
    </div>
  );
}
