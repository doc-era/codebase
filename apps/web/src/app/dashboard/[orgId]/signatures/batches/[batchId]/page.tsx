"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, FileSignature, FileText, ExternalLink } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useGetSignatureBatchQuery } from "@/hooks/api/signatures/use-get-signature-batch.query";
import { BatchStatusBadge } from "@/components/documents/signatures/BatchStatusBadge";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { useOrganizationProduct } from "@/hooks/use-product";
import { formatDistanceToNow, format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { SignatureRequestStatus } from "@/types/signature";
import { buildDocumentUrl } from "../../../../../../utils/buildDocumentUrl";

type Props = {
  params: Promise<{ orgId: string; batchId: string }>;
};

const statusColors: Record<SignatureRequestStatus, string> = {
  [SignatureRequestStatus.PENDING]: "bg-gray-100 text-gray-700",
  [SignatureRequestStatus.IN_PROGRESS]: "bg-blue-100 text-blue-700",
  [SignatureRequestStatus.COMPLETED]: "bg-green-100 text-green-700",
  [SignatureRequestStatus.CANCELLED]: "bg-red-100 text-red-700",
  [SignatureRequestStatus.EXPIRED]: "bg-orange-100 text-orange-700",
};

const statusLabels: Record<SignatureRequestStatus, string> = {
  [SignatureRequestStatus.PENDING]: "Pendente",
  [SignatureRequestStatus.IN_PROGRESS]: "Em Progresso",
  [SignatureRequestStatus.COMPLETED]: "Concluído",
  [SignatureRequestStatus.CANCELLED]: "Cancelado",
  [SignatureRequestStatus.EXPIRED]: "Expirado",
};

export default function SignatureBatchDetailPage({ params }: Props) {
  const { orgId, batchId } = use(params);
  const router = useRouter();

  const hasProduct = useOrganizationProduct(orgId);
  const hasSignatureProduct = hasProduct("document-signer");

  const {
    data: batch,
    isLoading,
    error,
  } = useGetSignatureBatchQuery({
    organizationId: orgId,
    batchId,
    enabled: hasSignatureProduct,
  });

  if (!hasSignatureProduct) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <FileSignature className="h-16 w-16 text-muted-foreground mb-4 opacity-50" />
          <h3 className="text-lg font-medium mb-2">Recurso não disponível</h3>
          <p className="text-sm text-muted-foreground text-center max-w-md">
            O módulo de assinaturas em lote não está ativo para esta organização
          </p>
        </CardContent>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error || !batch) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <FileSignature className="h-16 w-16 text-destructive mb-4 opacity-50" />
          <h3 className="text-lg font-medium mb-2">Erro ao carregar lote</h3>
          <p className="text-sm text-muted-foreground text-center max-w-md">
            Não foi possível carregar os detalhes do lote de assinaturas
          </p>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() =>
              router.push(`/dashboard/${orgId}/signatures/batches`)
            }
          >
            Voltar para listagem
          </Button>
        </CardContent>
      </Card>
    );
  }

  const getProgressPercentage = () => {
    const total = batch.totalDocuments;
    if (total === 0) return 0;

    const completed = batch.statistics.completed;
    return Math.round((completed / total) * 100);
  };

  return (
    <OrganizationPermissionGuard permission="document_signer.view">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() =>
              router.push(`/dashboard/${orgId}/signatures/batches`)
            }
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold">Detalhes do Lote</h1>
            <p className="text-muted-foreground">
              Acompanhe o progresso das assinaturas
            </p>
          </div>
        </div>

        {/* Batch Info Card */}
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-muted">
                  <FileSignature className="h-6 w-6 text-blue-500" />
                </div>
                <div>
                  <CardTitle className="text-xl mb-2">
                    Lote de {batch.totalDocuments}{" "}
                    {batch.totalDocuments === 1 ? "documento" : "documentos"}
                  </CardTitle>
                  <div className="flex flex-wrap items-center gap-2">
                    <BatchStatusBadge
                      status={
                        batch.status as
                          | "pending"
                          | "in_progress"
                          | "completed"
                          | "cancelled"
                      }
                    />
                    <Badge variant="outline">
                      {getProgressPercentage()}% concluído
                    </Badge>
                  </div>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 @[600px]:grid-cols-2 gap-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  Criado por
                </p>
                <p className="text-base">
                  {batch.createdBy.firstName} {batch.createdBy.lastName}
                </p>
                <p className="text-sm text-muted-foreground">
                  {batch.createdBy.email}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  Data de criação
                </p>
                <p className="text-base">
                  {format(new Date(batch.createdAt), "dd/MM/yyyy 'às' HH:mm", {
                    locale: ptBR,
                  })}
                </p>
                <p className="text-sm text-muted-foreground">
                  {formatDistanceToNow(new Date(batch.createdAt), {
                    addSuffix: true,
                    locale: ptBR,
                  })}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Statistics Card */}
        <Card>
          <CardHeader>
            <CardTitle>Estatísticas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 @[600px]:grid-cols-5 gap-4">
              <div className="text-center p-4 rounded-lg bg-gray-50">
                <p className="text-3xl font-bold text-gray-600">
                  {batch.statistics.pending}
                </p>
                <p className="text-sm text-muted-foreground mt-1">Pendentes</p>
              </div>
              <div className="text-center p-4 rounded-lg bg-blue-50">
                <p className="text-3xl font-bold text-blue-600">
                  {batch.statistics.inProgress}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  Em Progresso
                </p>
              </div>
              <div className="text-center p-4 rounded-lg bg-green-50">
                <p className="text-3xl font-bold text-green-600">
                  {batch.statistics.completed}
                </p>
                <p className="text-sm text-muted-foreground mt-1">Concluídos</p>
              </div>
              <div className="text-center p-4 rounded-lg bg-red-50">
                <p className="text-3xl font-bold text-red-600">
                  {batch.statistics.cancelled}
                </p>
                <p className="text-sm text-muted-foreground mt-1">Cancelados</p>
              </div>
              <div className="text-center p-4 rounded-lg bg-orange-50">
                <p className="text-3xl font-bold text-orange-600">
                  {batch.statistics.expired}
                </p>
                <p className="text-sm text-muted-foreground mt-1">Expirados</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Documents List Card */}
        <Card>
          <CardHeader>
            <CardTitle>Documentos do Lote</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {batch.signatureRequests.map((request) => (
                <div
                  key={request.id}
                  className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <FileText className="h-5 w-5 text-green-500 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">
                        {request.documentName}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <Badge variant="outline" className="text-xs">
                          Versão {request.versionNumber}
                        </Badge>
                        <Badge
                          variant="secondary"
                          className={`text-xs ${statusColors[request.status]}`}
                        >
                          {statusLabels[request.status]}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {request.signedCount} de {request.signersCount}{" "}
                          assinado
                          {request.signedCount !== 1 ? "s" : ""}
                        </span>
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      router.push(buildDocumentUrl(orgId, request.documentId))
                    }
                  >
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </OrganizationPermissionGuard>
  );
}
