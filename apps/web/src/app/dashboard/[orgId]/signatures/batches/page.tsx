"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { FileSignature } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useListSignatureBatchesQuery } from "@/hooks/api/signatures/use-list-signature-batches.query";
import { BatchStatusBadge } from "@/components/documents/signatures/BatchStatusBadge";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { useOrganizationProduct } from "@/hooks/use-product";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { SignatureBatch } from "@/types/signature";

type Props = {
  params: Promise<{ orgId: string }>;
};

export default function SignatureBatchesPage({ params }: Props) {
  const { orgId } = use(params);
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<
    "pending" | "in_progress" | "completed" | "cancelled" | undefined
  >(undefined);
  const [currentPage, setCurrentPage] = useState(1);
  const pageLimit = 10;

  const hasProduct = useOrganizationProduct(orgId);
  const hasSignatureProduct = hasProduct("document-signer");

  const { data, isLoading, error } = useListSignatureBatchesQuery({
    organizationId: orgId,
    page: currentPage,
    limit: pageLimit,
    status: statusFilter,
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

  const totalPages = data?.totalPages || 1;

  const handleViewBatch = (batchId: string) => {
    router.push(`/dashboard/${orgId}/signatures/batches/${batchId}`);
  };

  const getProgressPercentage = (batch: SignatureBatch) => {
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
          
          <div className="relative flex flex-col @[600px]:flex-row @[600px]:items-center @[600px]:justify-between gap-4 sm:gap-6">
            <div className="flex-1 min-w-0 space-y-1 sm:space-y-2">
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight">
                <span className="bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text text-transparent">
                  Assinaturas em Lote
                </span>
              </h1>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                Gerencie lotes de solicitações de assinatura de documentos
              </p>
            </div>

            <div className="flex items-center gap-3">
              <Select
                value={statusFilter || "all"}
                onValueChange={(value) => {
                  setStatusFilter(
                    value === "all" ? undefined : (value as typeof statusFilter)
                  );
                  setCurrentPage(1);
                }}
              >
                <SelectTrigger className="w-full @[600px]:w-[180px] shadow-sm transition-all duration-200 hover:shadow-md">
                  <SelectValue placeholder="Filtrar por status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="pending">Pendente</SelectItem>
                  <SelectItem value="in_progress">Em Progresso</SelectItem>
                  <SelectItem value="completed">Concluído</SelectItem>
                  <SelectItem value="cancelled">Cancelado</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Card key={i} variant="elevated" className="p-4 sm:p-6">
                <div className="space-y-4">
                  <div className="flex items-start gap-3 sm:gap-4">
                    <Skeleton variant="rectangular" className="h-12 w-12 sm:h-14 sm:w-14 rounded-xl flex-shrink-0" />
                    <div className="flex-1 space-y-2 sm:space-y-3">
                      <Skeleton variant="text" className="h-6 sm:h-7 w-2/3" />
                      <div className="flex gap-2">
                        <Skeleton variant="rectangular" className="h-5 w-20 rounded-full" />
                        <Skeleton variant="rectangular" className="h-5 w-24 rounded-full" />
                      </div>
                    </div>
                    <Skeleton variant="rectangular" className="h-7 w-24 sm:w-28 rounded-md" />
                  </div>
                  <div className="pt-4 border-t space-y-3">
                    <div className="flex flex-wrap gap-3 sm:gap-4">
                      <Skeleton variant="rectangular" className="h-5 w-24 rounded-full" />
                      <Skeleton variant="rectangular" className="h-5 w-28 rounded-full" />
                      <Skeleton variant="rectangular" className="h-5 w-24 rounded-full" />
                    </div>
                    <div className="flex items-center justify-end">
                      <Skeleton variant="rectangular" className="h-9 w-32 rounded-md" />
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="py-8 sm:py-12">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FileSignature className="h-8 w-8 sm:h-10 sm:w-10 text-destructive" />
                </EmptyMedia>
                <EmptyTitle>Erro ao carregar lotes</EmptyTitle>
                <EmptyDescription>
                  Ocorreu um erro ao carregar os lotes de assinaturas. Tente novamente.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !error && data?.batches.length === 0 && (
          <div className="py-8 sm:py-12">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FileSignature className="h-8 w-8 sm:h-10 sm:w-10" />
                </EmptyMedia>
                <EmptyTitle>Nenhum lote encontrado</EmptyTitle>
                <EmptyDescription>
                  {statusFilter
                    ? `Não há lotes com status "${statusFilter}"`
                    : "Ainda não há lotes de assinaturas criados"}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        )}

        {/* Batches List */}
        {!isLoading && !error && data && data.batches.length > 0 && (
          <div className="space-y-4">
            {data.batches.map((batch) => {
              const progress = getProgressPercentage(batch);

              return (
                <Card
                  key={batch.id}
                  variant="elevated"
                  className="group relative overflow-hidden transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5 cursor-pointer border-l-4 border-l-blue-500"
                  onClick={() => handleViewBatch(batch.id)}
                >
                  {/* Gradiente sutil de fundo no hover */}
                  <div className="absolute inset-0 bg-gradient-to-br opacity-0 transition-opacity duration-300 group-hover:opacity-100 from-primary/5 via-transparent to-primary/5" />
                  
                  <CardContent className="relative p-4 sm:p-6">
                    <div className="flex flex-col @[600px]:flex-row @[600px]:items-start @[600px]:justify-between gap-4 sm:gap-6 mb-4">
                      <div className="flex items-start gap-3 sm:gap-4 flex-1 min-w-0">
                        <div className="p-2.5 sm:p-3 rounded-xl bg-blue-50 group-hover:bg-blue-100 transition-colors duration-200 flex-shrink-0">
                          <FileSignature className="h-5 w-5 sm:h-6 sm:w-6 text-blue-600 transition-colors duration-200 group-hover:text-blue-700" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-2 sm:mb-3">
                            <h3 className="text-base sm:text-lg md:text-xl font-semibold">
                              Lote de {batch.totalDocuments}{" "}
                              {batch.totalDocuments === 1
                                ? "documento"
                                : "documentos"}
                            </h3>
                            <BatchStatusBadge
                              status={
                                batch.status as
                                  | "pending"
                                  | "in_progress"
                                  | "completed"
                                  | "cancelled"
                              }
                              size="sm"
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs sm:text-sm text-muted-foreground">
                            <span className="flex items-center gap-1">
                              Criado por {batch.createdBy.firstName}{" "}
                              {batch.createdBy.lastName}
                            </span>
                            <span className="hidden sm:inline">•</span>
                            <span>
                              {formatDistanceToNow(new Date(batch.createdAt), {
                                addSuffix: true,
                                locale: ptBR,
                              })}
                            </span>
                          </div>
                        </div>
                      </div>
                      <Badge
                        variant="outline"
                        className="text-xs sm:text-sm font-semibold shadow-sm"
                      >
                        {progress}% concluído
                      </Badge>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-2 pt-4 border-t">
                      <div className="flex flex-wrap items-center gap-3 sm:gap-4 flex-1">
                        {batch.statistics.pending > 0 && (
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-gray-500" />
                            <span className="text-xs sm:text-sm font-medium">
                              {batch.statistics.pending} pendente
                              {batch.statistics.pending !== 1 ? "s" : ""}
                            </span>
                          </div>
                        )}
                        {batch.statistics.inProgress > 0 && (
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-blue-500" />
                            <span className="text-xs sm:text-sm font-medium">
                              {batch.statistics.inProgress} em progresso
                            </span>
                          </div>
                        )}
                        {batch.statistics.completed > 0 && (
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-green-500" />
                            <span className="text-xs sm:text-sm font-medium">
                              {batch.statistics.completed} concluído
                              {batch.statistics.completed !== 1 ? "s" : ""}
                            </span>
                          </div>
                        )}
                        {batch.statistics.cancelled > 0 && (
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-red-500" />
                            <span className="text-xs sm:text-sm font-medium">
                              {batch.statistics.cancelled} cancelado
                              {batch.statistics.cancelled !== 1 ? "s" : ""}
                            </span>
                          </div>
                        )}
                        {batch.statistics.expired > 0 && (
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-orange-500" />
                            <span className="text-xs sm:text-sm font-medium">
                              {batch.statistics.expired} expirado
                              {batch.statistics.expired !== 1 ? "s" : ""}
                            </span>
                          </div>
                        )}
                      </div>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="ml-auto shadow-sm transition-all duration-200 hover:shadow-md"
                      >
                        Ver detalhes →
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {data && totalPages > 1 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-0">
            <p className="text-xs sm:text-sm text-muted-foreground">
              Página {currentPage} de {totalPages}
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                disabled={currentPage === 1 || isLoading}
                className="shadow-sm transition-all duration-200 hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Anterior
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setCurrentPage((prev) => Math.min(totalPages, prev + 1))
                }
                disabled={currentPage === totalPages || isLoading}
                className="shadow-sm transition-all duration-200 hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Próxima
              </Button>
            </div>
          </div>
        )}
      </div>
    </OrganizationPermissionGuard>
  );
}
