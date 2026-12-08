"use client";

import { useMemo, useState } from "react";
import { Tag } from "lucide-react";
import { CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { InlineError } from "@/components/de";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { useDocumentTypesQuery } from "@/hooks/api/documents/document-types/use-document-types.query";
import { DocumentTypesBadges } from "../document-types/DocumentTypesBadges";
import { AssignDocumentTypesDialog } from "../document-types/AssignDocumentTypesDialog";
import { DocumentSectionProps } from "./types";
import { useOrganizationProducts } from "../../../hooks/use-product";
import { CollapsibleCard } from "../../ui/CollapsibleCard";

export function DocumentTypesSection({
  selectedNode,
  orgId,
}: DocumentSectionProps) {
  const { hasProduct } = useOrganizationProducts(orgId);

  const [assignTypesOpen, setAssignTypesOpen] = useState(false);

  const hasDocumentWorkflowsProduct = useMemo(
    () => hasProduct("document-workflows"),
    [hasProduct]
  );

  const {
    data: documentTypesData,
    isLoading: isLoadingDocumentTypes,
    isError: typesFailed,
    refetch: retryTypes,
    isRefetching: isRetryingTypes,
  } = useDocumentTypesQuery({
      organizationId: orgId,
      documentId: selectedNode.id,
      enabled: selectedNode.type === "document" && hasDocumentWorkflowsProduct,
    });

  if (!hasDocumentWorkflowsProduct) {
    return null;
  }

  return (
    <OrganizationPermissionGuard permission="document-types.read">
      <CollapsibleCard
        id="document-types"
        header={
          <div className="flex items-center justify-between w-full">
            <CardTitle className="text-base flex items-center gap-2">
              <Tag className="h-4 w-4" />
              Tipos
            </CardTitle>
            <OrganizationPermissionGuard permission="document-types.update">
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  setAssignTypesOpen(true);
                }}
              >
                Gerenciar Tipos
              </Button>
            </OrganizationPermissionGuard>
          </div>
        }
      >
        {isLoadingDocumentTypes ? (
          <Skeleton className="h-6 w-full" />
        ) : typesFailed ? (
          <InlineError onRetry={retryTypes} retrying={isRetryingTypes}>
            Não foi possível carregar os tipos.
          </InlineError>
        ) : documentTypesData && documentTypesData.documentTypes.length > 0 ? (
          <DocumentTypesBadges
            documentTypes={documentTypesData.documentTypes}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            Nenhum tipo atribuído a este documento
          </p>
        )}
      </CollapsibleCard>

      <AssignDocumentTypesDialog
        organizationId={orgId}
        documentId={selectedNode.id}
        documentName={selectedNode.name}
        open={assignTypesOpen}
        onOpenChange={setAssignTypesOpen}
      />
    </OrganizationPermissionGuard>
  );
}
