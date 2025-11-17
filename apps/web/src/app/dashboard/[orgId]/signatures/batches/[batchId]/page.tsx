"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, FileSignature, FileText, ExternalLink } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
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
        <div className="relative overflow-hidden rounded-lg border bg-gradient-to-br from-card via-card to-muted/20 p-4 sm:p-6 shadow-sm">
          <Skeleton variant="text" className="h-8 sm:h-10 w-64" />
          <Skeleton variant="text" className="h-4 w-96 mt-2" />
        </div>
        <Card variant="elevated" className="p-4 sm:p-6">
          <div className="space-y-4">
            <div className="flex items-start gap-3 sm:gap-4">
              <Skeleton variant="rectangular" className="h-12 w-12 sm:h-14 sm:w-14 rounded-lg flex-shrink-0" />
              <div className="flex-1 space-y-2 sm:space-y-3">
                <Skeleton variant="text" className="h-6 sm:h-7 w-2/3" />
                <div className="flex gap-2">
                  <Skeleton variant="rectangular" className="h-5 w-20 rounded-full" />
                  <Skeleton variant="rectangular" className="h-5 w-24 rounded-full" />
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 @[600px]:grid-cols-2 gap-4 pt-4 border-t">
              <Skeleton variant="text" className="h-4 w-full" />
              <Skeleton variant="text" className="h-4 w-full" />
            </div>
          </div>
        </Card>
        <Card variant="elevated" className="p-4 sm:p-6">
          <Skeleton variant="text" className="h-6 w-32 mb-4" />
          <div className="grid grid-cols-2 @[600px]:grid-cols-5 gap-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} variant="rectangular" className="h-20 rounded-lg" />
            ))}
          </div>
        </Card>
      </div>
    );
  }

  if (error || !batch) {
    return (
      <div className="py-8 sm:py-12">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileSignature className="h-8 w-8 sm:h-10 sm:w-10 text-destructive" />
            </EmptyMedia>
            <EmptyTitle>Erro ao carregar lote</EmptyTitle>
            <EmptyDescription>
              Não foi possível carregar os detalhes do lote de assinaturas
            </EmptyDescription>
          </EmptyHeader>
          <div className="mt-6 flex justify-center">
            <Button
              variant="outline"
              onClick={() =>
                router.push(`/dashboard/${orgId}/signatures/batches`)
              }
              className="shadow-sm transition-all duration-200 hover:shadow-md"
            >
              Voltar para listagem
            </Button>
          </div>
        </Empty>
      </div>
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
        <div className="relative overflow-hidden rounded-lg border bg-gradient-to-br from-card via-card to-muted/20 p-4 sm:p-6 shadow-sm">
          {/* Gradiente sutil de fundo */}
          <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5 opacity-50" />
          
          <div className="relative flex items-center gap-3 sm:gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() =>
                router.push(`/dashboard/${orgId}/signatures/batches`)
              }
              className="h-9 w-9 sm:h-10 sm:w-10 shadow-sm transition-all duration-200 hover:shadow-md"
            >
              <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
            </Button>
            <div className="flex-1 min-w-0 space-y-1 sm:space-y-2">
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight">
                <span className="bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text text-transparent">
                  Detalhes do Lote
                </span>
              </h1>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                Acompanhe o progresso das assinaturas
              </p>
            </div>
          </div>
        </div>

        {/* Batch Info Card */}
        <Card variant="elevated" className="transition-all duration-200">
          <CardHeader>
            <div className="flex items-start gap-3 sm:gap-4">
              <div className="p-2.5 sm:p-3 rounded-lg bg-muted/50 transition-colors duration-200 flex-shrink-0">
                <FileSignature className="h-5 w-5 sm:h-6 sm:w-6 text-blue-500" />
              </div>
              <div className="flex-1 min-w-0">
                <CardTitle className="text-lg sm:text-xl md:text-2xl mb-2 sm:mb-3">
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
                  <Badge variant="outline" className="shadow-sm">
                    {getProgressPercentage()}% concluído
                  </Badge>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 @[600px]:grid-cols-2 gap-4 sm:gap-6">
              <div className="space-y-1">
                <p className="text-xs sm:text-sm font-medium text-muted-foreground">
                  Criado por
                </p>
                <p className="text-sm sm:text-base font-medium">
                  {batch.createdBy.firstName} {batch.createdBy.lastName}
                </p>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  {batch.createdBy.email}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs sm:text-sm font-medium text-muted-foreground">
                  Data de criação
                </p>
                <p className="text-sm sm:text-base font-medium">
                  {format(new Date(batch.createdAt), "dd/MM/yyyy 'às' HH:mm", {
                    locale: ptBR,
                  })}
                </p>
                <p className="text-xs sm:text-sm text-muted-foreground">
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
        <Card variant="elevated" className="transition-all duration-200">
          <CardHeader>
            <CardTitle className="text-lg sm:text-xl">Estatísticas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 @[600px]:grid-cols-5 gap-3 sm:gap-4">
              <div className="text-center p-3 sm:p-4 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors duration-200 group">
                <p className="text-2xl sm:text-3xl font-bold text-gray-600 group-hover:text-gray-700 transition-colors duration-200">
                  {batch.statistics.pending}
                </p>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1">Pendentes</p>
              </div>
              <div className="text-center p-3 sm:p-4 rounded-lg bg-blue-50 hover:bg-blue-100 transition-colors duration-200 group">
                <p className="text-2xl sm:text-3xl font-bold text-blue-600 group-hover:text-blue-700 transition-colors duration-200">
                  {batch.statistics.inProgress}
                </p>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                  Em Progresso
                </p>
              </div>
              <div className="text-center p-3 sm:p-4 rounded-lg bg-green-50 hover:bg-green-100 transition-colors duration-200 group">
                <p className="text-2xl sm:text-3xl font-bold text-green-600 group-hover:text-green-700 transition-colors duration-200">
                  {batch.statistics.completed}
                </p>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1">Concluídos</p>
              </div>
              <div className="text-center p-3 sm:p-4 rounded-lg bg-red-50 hover:bg-red-100 transition-colors duration-200 group">
                <p className="text-2xl sm:text-3xl font-bold text-red-600 group-hover:text-red-700 transition-colors duration-200">
                  {batch.statistics.cancelled}
                </p>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1">Cancelados</p>
              </div>
              <div className="text-center p-3 sm:p-4 rounded-lg bg-orange-50 hover:bg-orange-100 transition-colors duration-200 group">
                <p className="text-2xl sm:text-3xl font-bold text-orange-600 group-hover:text-orange-700 transition-colors duration-200">
                  {batch.statistics.expired}
                </p>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1">Expirados</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Documents List Card */}
        <Card variant="elevated" className="transition-all duration-200">
          <CardHeader>
            <CardTitle className="text-lg sm:text-xl">Documentos do Lote</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 sm:space-y-3">
              {batch.signatureRequests.map((request) => (
                <div
                  key={request.id}
                  className="flex items-center justify-between p-3 sm:p-4 border rounded-lg hover:bg-muted/50 hover:shadow-sm transition-all duration-200 group"
                >
                  <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
                    <FileText className="h-4 w-4 sm:h-5 sm:w-5 text-green-500 flex-shrink-0 group-hover:text-green-600 transition-colors duration-200" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm sm:text-base font-medium truncate">
                        {request.documentName}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-1.5">
                        <Badge variant="outline" className="text-xs shadow-sm">
                          Versão {request.versionNumber}
                        </Badge>
                        <Badge
                          variant="secondary"
                          className={`text-xs shadow-sm ${statusColors[request.status]}`}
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
                    className="h-8 w-8 sm:h-9 sm:w-9 shadow-sm transition-all duration-200 hover:shadow-md"
                  >
                    <ExternalLink className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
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
