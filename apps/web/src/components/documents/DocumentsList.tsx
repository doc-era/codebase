"use client";

import { useState } from "react";
import {
  Folder,
  FileText,
  MoreVertical,
  FolderOpen,
  Users,
  Calendar,
  Loader2,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  useListFoldersQuery,
  type Folder as FolderType,
  type DocumentItem,
} from "@/hooks/api/documents/use-list-folders.query";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

interface DocumentsListProps {
  organizationId: string;
  parentFolderId?: string;
  onFolderClick?: (folderId: string, folderName: string) => void;
  onDocumentClick?: (documentId: string) => void;
}

export function DocumentsList({
  organizationId,
  parentFolderId,
  onFolderClick,
  onDocumentClick,
}: DocumentsListProps) {
  const { data, isLoading, error } = useListFoldersQuery({
    organizationId,
    parentFolderId,
  });

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <CardContent className="p-4">
              <Skeleton className="h-20 w-full" />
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
          Erro ao carregar documentos. Tente novamente.
        </p>
      </div>
    );
  }

  const hasContent =
    data && (data.folders.length > 0 || data.documents.length > 0);

  if (!hasContent) {
    return (
      <div className="text-center py-12 border-2 border-dashed rounded-lg">
        <FolderOpen className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
        <h3 className="text-lg font-semibold mb-2">Nenhum item encontrado</h3>
        <p className="text-sm text-muted-foreground">
          Crie uma pasta ou documento para começar
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {/* Folders */}
      {data.folders.map((folder) => (
        <FolderCard
          key={folder.id}
          folder={folder}
          onClick={() => onFolderClick?.(folder.id, folder.name)}
        />
      ))}

      {/* Documents */}
      {data.documents.map((document) => (
        <DocumentCard
          key={document.id}
          document={document}
          onClick={() => onDocumentClick?.(document.id)}
        />
      ))}
    </div>
  );
}

function FolderCard({
  folder,
  onClick,
}: {
  folder: FolderType;
  onClick: () => void;
}) {
  return (
    <Card
      className="hover:bg-muted/50 transition-colors cursor-pointer group"
      onClick={onClick}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-2 flex-1">
            <Folder className="h-8 w-8 text-blue-500 flex-shrink-0" />
            <div className="min-w-0 flex-1">
              <h3 className="font-medium truncate group-hover:text-primary transition-colors">
                {folder.name}
              </h3>
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem>Editar</DropdownMenuItem>
              <DropdownMenuItem>Mover</DropdownMenuItem>
              <DropdownMenuItem className="text-destructive">
                Excluir
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {folder.description && (
          <p className="text-xs text-muted-foreground mb-3 line-clamp-2">
            {folder.description}
          </p>
        )}

        <div className="flex flex-wrap gap-2 mb-3">
          {folder.departments.length > 0 ? (
            folder.departments.map((dept) => (
              <Badge key={dept.id} variant="secondary" className="text-xs">
                {dept.name}
              </Badge>
            ))
          ) : (
            <Badge variant="outline" className="text-xs">
              Todos os departamentos
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Calendar className="h-3 w-3" />
          {formatDistanceToNow(new Date(folder.createdAt), {
            addSuffix: true,
            locale: ptBR,
          })}
        </div>
      </CardContent>
    </Card>
  );
}

function DocumentCard({
  document,
  onClick,
}: {
  document: DocumentItem;
  onClick: () => void;
}) {
  return (
    <Card
      className="hover:bg-muted/50 transition-colors cursor-pointer group"
      onClick={onClick}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-2 flex-1">
            <FileText className="h-8 w-8 text-green-500 flex-shrink-0" />
            <div className="min-w-0 flex-1">
              <h3 className="font-medium truncate group-hover:text-primary transition-colors">
                {document.name}
              </h3>
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem>Upload nova versão</DropdownMenuItem>
              <DropdownMenuItem>Editar</DropdownMenuItem>
              <DropdownMenuItem>Mover</DropdownMenuItem>
              <DropdownMenuItem className="text-destructive">
                Excluir
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {document.description && (
          <p className="text-xs text-muted-foreground mb-3 line-clamp-2">
            {document.description}
          </p>
        )}

        {document.latestVersion && (
          <div className="text-xs text-muted-foreground mb-3">
            <span className="font-medium">v{document.latestVersion.versionNumber}</span>
            {" · "}
            {document.latestVersion.storageFile.originalName}
          </div>
        )}

        <div className="flex flex-wrap gap-2 mb-3">
          {document.departments.length > 0 ? (
            document.departments.map((dept) => (
              <Badge key={dept.id} variant="secondary" className="text-xs">
                {dept.name}
              </Badge>
            ))
          ) : (
            <Badge variant="outline" className="text-xs">
              Todos os departamentos
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Calendar className="h-3 w-3" />
          {formatDistanceToNow(new Date(document.createdAt), {
            addSuffix: true,
            locale: ptBR,
          })}
        </div>
      </CardContent>
    </Card>
  );
}

