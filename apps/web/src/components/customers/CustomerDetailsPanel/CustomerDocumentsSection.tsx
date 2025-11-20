"use client";

import { useState } from "react";
import { FileText, Plus, Trash2, ExternalLink } from "lucide-react";
import { CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { BaseSectionProps } from "./types";
import { CollapsibleCard } from "../../ui/CollapsibleCard";
import { useCustomerDocumentsQuery } from "@/hooks/api/customers/use-customer-documents.query";
import { useUnlinkDocumentMutation } from "@/hooks/api/customers/use-unlink-document.mutation";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { Skeleton } from "@/components/ui/skeleton";
import { LinkDocumentDialog } from "../LinkDocumentDialog";
import { buildDocumentUrl } from "../../../utils/buildDocumentUrl";

interface CustomerDocumentsSectionProps extends BaseSectionProps {
  orgId: string;
}

export function CustomerDocumentsSection({
  customer,
  orgId,
}: CustomerDocumentsSectionProps) {
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);

  const { data: documentsData, isLoading } = useCustomerDocumentsQuery(
    orgId,
    customer.id
  );
  const unlinkMutation = useUnlinkDocumentMutation({
    organizationId: orgId,
    customerId: customer.id,
  });

  const documents = documentsData?.data || [];

  const handleUnlink = (documentId: string) => {
    if (
      confirm("Tem certeza que deseja desvincular este documento do cliente?")
    ) {
      unlinkMutation.mutate(documentId);
    }
  };

  return (
    <>
      <CollapsibleCard
        id="customer-documents"
        header={
          <div className="flex items-center justify-between w-full">
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Documentos Vinculados
              {documents.length > 0 && (
                <span className="text-sm font-normal text-muted-foreground">
                  ({documents.length})
                </span>
              )}
            </CardTitle>
            <OrganizationPermissionGuard permission="customers.link_documents">
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  setLinkDialogOpen(true);
                }}
              >
                <Plus className="h-4 w-4 mr-2" />
                Vincular
              </Button>
            </OrganizationPermissionGuard>
          </div>
        }
      >
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : documents.length > 0 ? (
          <div className="space-y-3">
            {documents.map((customerDoc) => (
              <div
                key={customerDoc.id}
                className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors"
              >
                <div className="flex-1 min-w-0 pr-4">
                  <p className="font-medium truncate text-sm">
                    {customerDoc.documentName}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Vinculado em{" "}
                    {format(new Date(customerDoc.linkedAt), "dd/MM/yyyy", {
                      locale: ptBR,
                    })}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      window.open(
                        buildDocumentUrl(orgId, customerDoc.documentId),
                        "_blank"
                      )
                    }
                  >
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                  <OrganizationPermissionGuard permission="customers.link_documents">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleUnlink(customerDoc.documentId)}
                      disabled={unlinkMutation.isPending}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </OrganizationPermissionGuard>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-8 text-center">
            <p className="text-sm text-muted-foreground">
              Nenhum documento vinculado a este cliente
            </p>
          </div>
        )}
      </CollapsibleCard>

      <LinkDocumentDialog
        open={linkDialogOpen}
        onOpenChange={setLinkDialogOpen}
        organizationId={orgId}
        customerId={customer.id}
      />
    </>
  );
}
