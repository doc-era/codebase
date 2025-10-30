"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Pencil, Trash2, Tag } from "lucide-react";
import { useListDocumentTypesQuery } from "@/hooks/api/documents/document-types/use-list-document-types.query";
import { DocumentType } from "@/types/document";
import { EditDocumentTypeDialog } from "./EditDocumentTypeDialog";
import { DeleteDocumentTypeDialog } from "./DeleteDocumentTypeDialog";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface DocumentTypesListProps {
  organizationId: string;
  search: string;
}

export function DocumentTypesList({
  organizationId,
  search,
}: DocumentTypesListProps) {
  const [editingType, setEditingType] = useState<DocumentType | null>(null);
  const [deletingType, setDeletingType] = useState<DocumentType | null>(null);

  const { data, isLoading } = useListDocumentTypesQuery({
    organizationId,
    search,
    limit: 100,
  });

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <Card key={i}>
            <CardContent className="p-4">
              <Skeleton className="h-6 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (!data || data.documentTypes.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-10">
          <Tag className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold mb-2">
            Nenhum tipo de documento encontrado
          </h3>
          <p className="text-sm text-muted-foreground text-center max-w-sm">
            {search
              ? "Tente alterar sua pesquisa."
              : "Crie seu primeiro tipo de documento para começar a organizar seus arquivos."}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div className="space-y-3">
        {data.documentTypes.map((type) => (
          <Card key={type.id} className="hover:shadow-md transition-shadow">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <Tag className="h-4 w-4 text-muted-foreground" />
                    <h4 className="font-medium">{type.name}</h4>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    Criado em{" "}
                    {format(new Date(type.createdAt), "dd MMM yyyy", {
                      locale: ptBR,
                    })}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditingType(type)}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDeletingType(type)}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {editingType && (
        <EditDocumentTypeDialog
          organizationId={organizationId}
          documentType={editingType}
          open={!!editingType}
          onOpenChange={(open) => !open && setEditingType(null)}
        />
      )}

      {deletingType && (
        <DeleteDocumentTypeDialog
          organizationId={organizationId}
          documentType={deletingType}
          open={!!deletingType}
          onOpenChange={(open) => !open && setDeletingType(null)}
        />
      )}
    </>
  );
}
