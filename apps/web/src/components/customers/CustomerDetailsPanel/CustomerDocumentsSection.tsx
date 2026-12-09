"use client";

import { useState } from "react";
import { ExternalLink, FileText, X } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Button, Panel, PanelEmpty, PanelError, PanelHeader, SkeletonLine } from "@/components/de";
import { useCustomerDocumentsQuery } from "@/hooks/api/customers/use-customer-documents.query";
import { useUnlinkDocumentMutation } from "@/hooks/api/customers/use-unlink-document.mutation";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { useOrganization } from "@/contexts/OrganizationContext";
import { LinkDocumentDialog } from "../LinkDocumentDialog";
import { UploadCustomerDocumentDialog } from "../UploadCustomerDocumentDialog";
import { buildDocumentUrl } from "../../../utils/buildDocumentUrl";
import { iconButtonClass, tdClass, thClass } from "../ui";
import { BaseSectionProps } from "./types";

interface CustomerDocumentsSectionProps extends BaseSectionProps {
  orgId: string;
}

export function CustomerDocumentsSection({
  customer,
  orgId,
}: CustomerDocumentsSectionProps) {
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const { hasPermission } = useOrganization();
  const canUpload = hasPermission("customers.link_documents") && hasPermission("documents.create");

  const { data: documentsData, isLoading, isError, refetch, isRefetching } = useCustomerDocumentsQuery(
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
      <Panel aria-label="Documentos vinculados">
        <PanelHeader
          title="Documentos vinculados"
          actions={
            <>
              {canUpload && (
                <Button size="sm" onClick={() => setUploadDialogOpen(true)}>
                  Enviar documento
                </Button>
              )}
              <OrganizationPermissionGuard permission="customers.link_documents">
                <Button size="sm" onClick={() => setLinkDialogOpen(true)}>
                  Vincular documento
                </Button>
              </OrganizationPermissionGuard>
            </>
          }
        />
        {isLoading ? (
          <div className="flex flex-col gap-3 p-4" aria-busy="true">
            <SkeletonLine className="h-10 w-full" />
            <SkeletonLine className="h-10 w-full" />
          </div>
        ) : isError ? (
          <PanelError
            title="Não foi possível carregar os documentos"
            onRetry={refetch}
            retrying={isRefetching}
            className="py-6"
          />
        ) : documents.length === 0 ? (
          <PanelEmpty icon={<FileText strokeWidth={1.75} />} title="Nenhum documento vinculado">
            Vincule contratos e outros arquivos deste cliente.
          </PanelEmpty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={thClass}>Nome</th>
                  <th className={thClass}>Vinculado em</th>
                  <th className={thClass}>
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {documents.map((customerDoc) => (
                  <tr key={customerDoc.id} className="hover:bg-de-surface-hover">
                    <td className={`${tdClass} font-medium`}>{customerDoc.documentName}</td>
                    <td className={`${tdClass} text-de-ink-muted`}>
                      {format(new Date(customerDoc.linkedAt), "dd/MM/yyyy", { locale: ptBR })}
                    </td>
                    <td className={`${tdClass} text-right whitespace-nowrap`}>
                      <button
                        type="button"
                        aria-label={`Abrir ${customerDoc.documentName}`}
                        className={iconButtonClass}
                        onClick={() => window.open(buildDocumentUrl(orgId, customerDoc.documentId), "_blank")}
                      >
                        <ExternalLink />
                      </button>
                      <OrganizationPermissionGuard permission="customers.link_documents">
                        <button
                          type="button"
                          aria-label={`Desvincular ${customerDoc.documentName}`}
                          className={iconButtonClass}
                          onClick={() => handleUnlink(customerDoc.documentId)}
                          disabled={unlinkMutation.isPending}
                        >
                          <X />
                        </button>
                      </OrganizationPermissionGuard>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {canUpload && (
        <UploadCustomerDocumentDialog
          open={uploadDialogOpen}
          onOpenChange={setUploadDialogOpen}
          organizationId={orgId}
          customerId={customer.id}
          customerFolderId={customer.folderId}
        />
      )}

      <LinkDocumentDialog
        open={linkDialogOpen}
        onOpenChange={setLinkDialogOpen}
        organizationId={orgId}
        customerId={customer.id}
      />
    </>
  );
}
