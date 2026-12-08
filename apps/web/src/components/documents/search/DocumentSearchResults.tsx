"use client";

import {
  FileText,
  Calendar,
  FolderOpen,
  Sparkles,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  SearchDocumentResult,
  SearchDocumentsResponse,
} from "@/types/document";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { renderHighlightedSnippet } from "@/lib/safe-text";

interface DocumentSearchResultsProps {
  data?: SearchDocumentsResponse;
  isLoading?: boolean;
  error?: Error | null;
  onDocumentClick?: (documentId: string) => void;
  onPageChange?: (page: number) => void;
  currentPage?: number;
}

export function DocumentSearchResults({
  data,
  isLoading = false,
  error,
  onDocumentClick,
  onPageChange,
  currentPage = 1,
}: DocumentSearchResultsProps) {
  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Card key={i}>
            <CardContent className="p-4">
              <Skeleton className="h-24 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-sm text-destructive">
          Erro ao buscar documentos. Tente novamente.
        </p>
      </div>
    );
  }

  if (!data || data.documents.length === 0) {
    return (
      <div className="text-center py-12 border-2 border-dashed rounded-lg">
        <FolderOpen className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
        <h3 className="text-lg font-semibold mb-2">
          Nenhum documento encontrado
        </h3>
        <p className="text-sm text-muted-foreground">
          Tente usar outros termos de busca
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Search Info Badge */}
      {data.searchedContent && (
        <div className="flex items-center gap-2">
          <Badge variant="default" className="gap-1">
            <Sparkles className="h-3 w-3" />
            Busca com conteúdo inteligente ativa
          </Badge>
        </div>
      )}

      {/* Results */}
      <div className="space-y-3">
        {data.documents.map((document) => (
          <DocumentResultCard
            key={document.id}
            document={document}
            onClick={() => onDocumentClick?.(document.id)}
            searchedContent={data.searchedContent}
          />
        ))}
      </div>

      {/* Pagination */}
      {data.pagination.totalPages > 1 && (
        <div className="flex items-center justify-between pt-4 border-t">
          <div className="text-sm text-muted-foreground">
            Página {data.pagination.page} de {data.pagination.totalPages}
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onPageChange?.(currentPage - 1)}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onPageChange?.(currentPage + 1)}
              disabled={!data.pagination.hasMore}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

interface DocumentResultCardProps {
  document: SearchDocumentResult;
  onClick: () => void;
  searchedContent: boolean;
}

function DocumentResultCard({
  document,
  onClick,
  searchedContent,
}: DocumentResultCardProps) {
  return (
    <Card
      className="hover:bg-muted/50 transition-colors cursor-pointer group"
      onClick={onClick}
    >
      <CardContent className="p-4">
        <div className="space-y-3">
          {/* Header */}
          <div className="flex items-start gap-3">
            <FileText className="h-8 w-8 text-de-success flex-shrink-0 mt-1" />
            <div className="flex-1 min-w-0">
              <h3 className="font-medium group-hover:text-primary transition-colors mb-1">
                {document.name}
              </h3>
              {document.description && (
                <p className="text-sm text-muted-foreground line-clamp-1">
                  {document.description}
                </p>
              )}
            </div>
          </div>

          {/* Snippet */}
          {document.snippet && (
            <div className="text-sm p-3 bg-muted/50 rounded-md border snippet-content">
              {renderHighlightedSnippet(document.snippet)}
            </div>
          )}

          {/* Metadata Row */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {/* Folder */}
            {document.folder && (
              <Badge variant="outline" className="gap-1">
                <FolderOpen className="h-3 w-3" />
                {document.folder.name}
              </Badge>
            )}

            {/* Departments */}
            {document.departments.length > 0 ? (
              document.departments.map((dept) => (
                <Badge key={dept.id} variant="secondary">
                  {dept.name}
                </Badge>
              ))
            ) : (
              <Badge variant="outline">Todos os departamentos</Badge>
            )}

            {/* OCR Status */}
            {searchedContent && document.latestVersion?.ocrStatus && (
              <Badge
                variant={
                  document.latestVersion.ocrStatus === "completed"
                    ? "default"
                    : "secondary"
                }
                className="gap-1"
              >
                <Sparkles className="h-3 w-3" />
                {document.latestVersion.ocrStatus === "completed"
                  ? "OCR Processado"
                  : "OCR Pendente"}
                {document.latestVersion.ocrConfidence &&
                  ` (${Math.round(document.latestVersion.ocrConfidence)}%)`}
              </Badge>
            )}

            {/* Version */}
            {document.latestVersion && (
              <span className="text-muted-foreground">
                v{document.latestVersion.versionNumber} ·{" "}
                {document.latestVersion.originalFilename}
              </span>
            )}

            {/* Date */}
            <div className="flex items-center gap-1 text-muted-foreground ml-auto">
              <Calendar className="h-3 w-3" />
              {formatDistanceToNow(new Date(document.updatedAt), {
                addSuffix: true,
                locale: ptBR,
              })}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
