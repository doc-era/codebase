"use client";

import { useState, useMemo } from "react";
import { FileSignature, Plus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CollapsibleCard } from "../../ui/CollapsibleCard";
import { SignatureRequestCard } from "./SignatureRequestCard";
import { CreateSignatureRequestDialog } from "./CreateSignatureRequestDialog";
import { OrganizationPermissionGuard } from "../../guards/OrganizationPermissionGuard";
import { useSignatureRequestsQuery } from "@/hooks/api/signatures/use-signature-requests.query";
import { useSignedDocumentVersionsQuery } from "@/hooks/api/signatures/use-signed-document-versions.query";
import {
  SignatureRequestStatus,
  SignedDocumentVersion,
} from "@/types/signature";

interface DocumentVersion {
  id: string;
  versionNumber: number;
  storageFile: {
    id: string;
    originalName: string;
    mimeType: string;
    size: number;
  };
}

interface SignatureRequestsSectionProps {
  documentId: string;
  organizationId: string;
  versions: DocumentVersion[];
  currentUserId: string;
  onViewDocument?: (versionId: string) => void;
}

export function SignatureRequestsSection({
  documentId,
  organizationId,
  versions,
  currentUserId,
  onViewDocument,
}: SignatureRequestsSectionProps) {
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<
    "all" | "active" | "completed" | "cancelled"
  >("all");

  const { data, isLoading, isError } = useSignatureRequestsQuery({
    organizationId,
    documentId,
  });

  const { data: signedVersionsData, isLoading: isLoadingSignedVersions } =
    useSignedDocumentVersionsQuery({
      organizationId,
      documentId,
    });

  const requests = useMemo(() => data?.data || [], [data]);
  const signedVersions = useMemo(
    () => signedVersionsData?.data || [],
    [signedVersionsData]
  );

  // Create a mapping of signatureRequestId to SignedDocumentVersion
  const signedVersionsMap = useMemo(() => {
    const map = new Map();
    signedVersions.forEach((version: SignedDocumentVersion) => {
      map.set(version.signatureRequestId, version);
    });
    return map;
  }, [signedVersions]);

  const filteredRequests = requests.filter((request) => {
    switch (activeTab) {
      case "active":
        return (
          request.status === SignatureRequestStatus.PENDING ||
          request.status === SignatureRequestStatus.IN_PROGRESS
        );
      case "completed":
        return request.status === SignatureRequestStatus.COMPLETED;
      case "cancelled":
        return request.status === SignatureRequestStatus.CANCELLED;
      default:
        return true;
    }
  });

  const activeCount = requests.filter(
    (r) =>
      r.status === SignatureRequestStatus.PENDING ||
      r.status === SignatureRequestStatus.IN_PROGRESS
  ).length;

  const completedCount = requests.filter(
    (r) => r.status === SignatureRequestStatus.COMPLETED
  ).length;

  const cancelledCount = requests.filter(
    (r) => r.status === SignatureRequestStatus.CANCELLED
  ).length;

  return (
    <>
      <CollapsibleCard
        id="signature-requests"
        header={
          <div className="flex items-center justify-between w-full">
            <CardTitle className="text-base flex items-center gap-2">
              <FileSignature className="h-4 w-4" />
              Solicitações de Assinatura
            </CardTitle>
            <OrganizationPermissionGuard permission="document_signer.create_request">
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  setCreateDialogOpen(true);
                }}
                disabled={versions.length === 0}
              >
                <Plus className="h-4 w-4 mr-2" />
                Nova Solicitação
              </Button>
            </OrganizationPermissionGuard>
          </div>
        }
      >
        {(isLoading || isLoadingSignedVersions) && (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        )}

      {isError && (
        <Alert variant="destructive">
          <AlertDescription>
            Erro ao carregar solicitações de assinatura. Tente novamente.
          </AlertDescription>
        </Alert>
      )}

      {!isLoading && !isError && (
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as typeof activeTab)}
        >
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="all">
              Todas {requests.length > 0 && `(${requests.length})`}
            </TabsTrigger>
            <TabsTrigger value="active">
              Ativas {activeCount > 0 && `(${activeCount})`}
            </TabsTrigger>
            <TabsTrigger value="completed">
              Concluídas {completedCount > 0 && `(${completedCount})`}
            </TabsTrigger>
            <TabsTrigger value="cancelled">
              Canceladas {cancelledCount > 0 && `(${cancelledCount})`}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="all" className="space-y-4 mt-4">
            {filteredRequests.length === 0 ? (
              <div className="text-center py-8 border rounded-md border-dashed">
                <FileSignature className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground mb-4">
                  Nenhuma solicitação de assinatura ainda
                </p>
                <OrganizationPermissionGuard permission="document_signer.create_request">
                  <Button
                    size="sm"
                    onClick={() => setCreateDialogOpen(true)}
                    disabled={versions.length === 0}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Criar Primeira Solicitação
                  </Button>
                </OrganizationPermissionGuard>
              </div>
            ) : (
              filteredRequests.map((request) => (
                <SignatureRequestCard
                  key={request.id}
                  request={request}
                  currentUserId={currentUserId}
                  organizationId={organizationId}
                  onViewDocument={
                    onViewDocument
                      ? () => onViewDocument(request.documentVersionId)
                      : undefined
                  }
                  signedVersion={signedVersionsMap.get(request.id)}
                />
              ))
            )}
          </TabsContent>

          <TabsContent value="active" className="space-y-4 mt-4">
            {filteredRequests.length === 0 ? (
              <div className="text-center py-8 border rounded-md border-dashed">
                <p className="text-sm text-muted-foreground">
                  Nenhuma solicitação ativa
                </p>
              </div>
            ) : (
              filteredRequests.map((request) => (
                <SignatureRequestCard
                  key={request.id}
                  request={request}
                  currentUserId={currentUserId}
                  organizationId={organizationId}
                  onViewDocument={
                    onViewDocument
                      ? () => onViewDocument(request.documentVersionId)
                      : undefined
                  }
                  signedVersion={signedVersionsMap.get(request.id)}
                />
              ))
            )}
          </TabsContent>

          <TabsContent value="completed" className="space-y-4 mt-4">
            {filteredRequests.length === 0 ? (
              <div className="text-center py-8 border rounded-md border-dashed">
                <p className="text-sm text-muted-foreground">
                  Nenhuma solicitação concluída
                </p>
              </div>
            ) : (
              filteredRequests.map((request) => (
                <SignatureRequestCard
                  key={request.id}
                  request={request}
                  currentUserId={currentUserId}
                  organizationId={organizationId}
                  onViewDocument={
                    onViewDocument
                      ? () => onViewDocument(request.documentVersionId)
                      : undefined
                  }
                  signedVersion={signedVersionsMap.get(request.id)}
                />
              ))
            )}
          </TabsContent>

          <TabsContent value="cancelled" className="space-y-4 mt-4">
            {filteredRequests.length === 0 ? (
              <div className="text-center py-8 border rounded-md border-dashed">
                <p className="text-sm text-muted-foreground">
                  Nenhuma solicitação cancelada
                </p>
              </div>
            ) : (
              filteredRequests.map((request) => (
                <SignatureRequestCard
                  key={request.id}
                  request={request}
                  currentUserId={currentUserId}
                  organizationId={organizationId}
                  onViewDocument={
                    onViewDocument
                      ? () => onViewDocument(request.documentVersionId)
                      : undefined
                  }
                  signedVersion={signedVersionsMap.get(request.id)}
                />
              ))
            )}
          </TabsContent>
        </Tabs>
      )}
      </CollapsibleCard>

      <CreateSignatureRequestDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        documentId={documentId}
        organizationId={organizationId}
        versions={versions}
      />
    </>
  );
}
