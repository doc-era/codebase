"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ExternalLink, FileText, X } from "lucide-react";
import { format } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { Button, Panel, PanelEmpty, PanelError, PanelHeader, SkeletonLine } from "@/components/de";
import { useCustomerDocumentsQuery } from "@/hooks/api/customers/use-customer-documents.query";
import { useUnlinkDocumentMutation } from "@/hooks/api/customers/use-unlink-document.mutation";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { useOrganization } from "@/contexts/OrganizationContext";
import { Switch } from "@/components/ui/switch";
import { useCustomerSettingsQuery } from "@/hooks/api/customers/use-customer-settings.query";
import { useCustomerPortalAccess } from "@/hooks/api/customers/use-customer-portal-access.query";
import {
  useUnshareCustomerDocument,
  useUpdateSharedDocumentVersion,
} from "@/hooks/api/customers/use-share-customer-document.mutation";
import { ShareDocumentDialog } from "../ShareDocumentDialog";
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
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const { hasPermission } = useOrganization();
  const canUpload = hasPermission("customers.link_documents") && hasPermission("documents.create");

  const [shareTarget, setShareTarget] = useState<{ documentId: string; documentName: string } | null>(null);
  const canShare = hasPermission("customers.portal_share");
  const { data: customerSettings } = useCustomerSettingsQuery(orgId);
  const showPortal = !!customerSettings?.portalEnabled && canShare;
  const { data: portalAccess } = useCustomerPortalAccess(orgId, customer.id, showPortal);
  const unshareMutation = useUnshareCustomerDocument(orgId, customer.id);
  const updateVersionMutation = useUpdateSharedDocumentVersion(orgId, customer.id);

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
      confirm(t("customers.documents.unlinkConfirm"))
    ) {
      unlinkMutation.mutate(documentId);
    }
  };

  return (
    <>
      <Panel aria-label={t("customers.documents.title")}>
        <PanelHeader
          title={t("customers.documents.title")}
          actions={
            <>
              {canUpload && (
                <Button size="sm" onClick={() => setUploadDialogOpen(true)}>
                  {t("customers.documents.upload")}
                </Button>
              )}
              <OrganizationPermissionGuard permission="customers.link_documents">
                <Button size="sm" onClick={() => setLinkDialogOpen(true)}>
                  {t("customers.documents.link")}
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
            title={t("customers.documents.loadError")}
            onRetry={refetch}
            retrying={isRefetching}
            className="py-6"
          />
        ) : documents.length === 0 ? (
          <PanelEmpty icon={<FileText strokeWidth={1.75} />} title={t("customers.documents.emptyTitle")}>
            {t("customers.documents.emptyHint")}
          </PanelEmpty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={thClass}>{t("customers.documents.columns.name")}</th>
                  <th className={thClass}>{t("customers.documents.columns.linkedAt")}</th>
                  {showPortal && <th className={thClass}>{t("customers.documents.columns.portal")}</th>}
                  <th className={thClass}>
                    <span className="sr-only">{t("customers.documents.columns.actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {documents.map((customerDoc) => (
                  <tr key={customerDoc.id} className="hover:bg-de-surface-hover">
                    <td className={`${tdClass} font-medium`}>{customerDoc.documentName}</td>
                    <td className={`${tdClass} text-de-ink-muted`}>
                      {format(new Date(customerDoc.linkedAt), "P", { locale: dateLocale })}
                    </td>
                    {showPortal && (
                      <td className={`${tdClass} whitespace-nowrap`}>
                        <div className="flex items-center gap-2">
                          <Switch
                            aria-label={t("customers.documents.portalAria", { name: customerDoc.documentName })}
                            checked={customerDoc.visibleInPortal}
                            disabled={unshareMutation.isPending}
                            onCheckedChange={(checked) =>
                              checked
                                ? setShareTarget({
                                    documentId: customerDoc.documentId,
                                    documentName: customerDoc.documentName,
                                  })
                                : unshareMutation.mutate(customerDoc.documentId)
                            }
                          />
                          {customerDoc.visibleInPortal && customerDoc.portalOutdated && (
                            <Button
                              size="sm"
                              onClick={() => updateVersionMutation.mutate(customerDoc.documentId)}
                              disabled={updateVersionMutation.isPending}
                            >
                              {t("customers.documents.updatePortal")}
                            </Button>
                          )}
                        </div>
                      </td>
                    )}
                    <td className={`${tdClass} text-right whitespace-nowrap`}>
                      <button
                        type="button"
                        aria-label={t("customers.documents.openAria", { name: customerDoc.documentName })}
                        className={iconButtonClass}
                        onClick={() => window.open(buildDocumentUrl(orgId, customerDoc.documentId), "_blank")}
                      >
                        <ExternalLink />
                      </button>
                      <OrganizationPermissionGuard permission="customers.link_documents">
                        <button
                          type="button"
                          aria-label={t("customers.documents.unlinkAria", { name: customerDoc.documentName })}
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

      {shareTarget && (
        <ShareDocumentDialog
          open
          onOpenChange={(open) => !open && setShareTarget(null)}
          organizationId={orgId}
          customerId={customer.id}
          documentId={shareTarget.documentId}
          documentName={shareTarget.documentName}
          canNotify={portalAccess?.status === "active"}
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
