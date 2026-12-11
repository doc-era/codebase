"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { InlineError, PanelSection, SectionAction, SkeletonLine } from "@/components/de";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { useDocumentTypesQuery } from "@/hooks/api/documents/document-types/use-document-types.query";
import { useOrganizationProducts } from "@/hooks/use-product";
import { DocumentTypesBadges } from "../document-types/DocumentTypesBadges";
import { AssignDocumentTypesDialog } from "../document-types/AssignDocumentTypesDialog";
import { DocumentSectionProps } from "./types";

export function DocumentTypesSection({ selectedNode, orgId }: DocumentSectionProps) {
  const t = useTranslations();
  const { hasProduct } = useOrganizationProducts(orgId);
  const [assignTypesOpen, setAssignTypesOpen] = useState(false);

  const hasDocumentWorkflowsProduct = useMemo(() => hasProduct("document-workflows"), [hasProduct]);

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
      <PanelSection
        title={t("documents.documentTypes.title")}
        collapsibleId="document-types"
        action={
          <OrganizationPermissionGuard permission="document-types.update">
            <SectionAction onClick={() => setAssignTypesOpen(true)}>{t("documents.explorer.panel.manage")}</SectionAction>
          </OrganizationPermissionGuard>
        }
      >
        {isLoadingDocumentTypes ? (
          <SkeletonLine className="h-[22px] w-2/3" />
        ) : typesFailed ? (
          <InlineError onRetry={retryTypes} retrying={isRetryingTypes}>
            {t("documents.documentTypes.loadError")}
          </InlineError>
        ) : documentTypesData && documentTypesData.documentTypes.length > 0 ? (
          <DocumentTypesBadges documentTypes={documentTypesData.documentTypes} />
        ) : (
          <p className="m-0 text-[13px] text-de-ink-muted">{t("documents.documentTypes.empty")}</p>
        )}
      </PanelSection>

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
