"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { FileSignature } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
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
        <div className="flex flex-col @[600px]:flex-row @[600px]:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Assinaturas em Lote</h1>
            <p className="text-muted-foreground">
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
              <SelectTrigger className="w-[180px]">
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

        {/* Loading State */}
        {isLoading && (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-40 w-full" />
            ))}
          </div>
        )}

        {/* Error State */}
        {error && (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FileSignature className="h-16 w-16 text-destructive mb-4 opacity-50" />
              <h3 className="text-lg font-medium mb-2">
                Erro ao carregar lotes
              </h3>
              <p className="text-sm text-muted-foreground text-center max-w-md">
                Ocorreu um erro ao carregar os lotes de assinaturas. Tente
                novamente.
              </p>
            </CardContent>
          </Card>
        )}

        {/* Empty State */}
        {!isLoading && !error && data?.batches.length === 0 && (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FileSignature className="h-16 w-16 text-muted-foreground mb-4 opacity-50" />
              <h3 className="text-lg font-medium mb-2">
                Nenhum lote encontrado
              </h3>
              <p className="text-sm text-muted-foreground text-center max-w-md">
                {statusFilter
                  ? `Não há lotes com status "${statusFilter}"`
                  : "Ainda não há lotes de assinaturas criados"}
              </p>
            </CardContent>
          </Card>
        )}

        {/* Batches List */}
        {!isLoading && !error && data && data.batches.length > 0 && (
          <div className="space-y-4">
            {data.batches.map((batch) => {
              const progress = getProgressPercentage(batch);

              return (
                <Card
                  key={batch.id}
                  className="hover:shadow-md transition-all cursor-pointer border-l-4 border-l-blue-500"
                  onClick={() => handleViewBatch(batch.id)}
                >
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between gap-6 mb-4">
                      <div className="flex items-start gap-4 flex-1 min-w-0">
                        <div className="p-3 rounded-xl bg-blue-50">
                          <FileSignature className="h-6 w-6 text-blue-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="text-lg font-semibold">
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
                          <div className="flex items-center gap-4 text-sm text-muted-foreground">
                            <span className="flex items-center gap-1">
                              Criado por {batch.createdBy.firstName}{" "}
                              {batch.createdBy.lastName}
                            </span>
                            <span>•</span>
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
                        className="text-sm font-semibold"
                      >
                        {progress}% concluído
                      </Badge>
                    </div>

                    <div className="flex items-center gap-2 pt-4 border-t">
                      <div className="flex items-center gap-4 flex-1">
                        {batch.statistics.pending > 0 && (
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-gray-500" />
                            <span className="text-sm font-medium">
                              {batch.statistics.pending} pendente
                              {batch.statistics.pending !== 1 ? "s" : ""}
                            </span>
                          </div>
                        )}
                        {batch.statistics.inProgress > 0 && (
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-blue-500" />
                            <span className="text-sm font-medium">
                              {batch.statistics.inProgress} em progresso
                            </span>
                          </div>
                        )}
                        {batch.statistics.completed > 0 && (
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-green-500" />
                            <span className="text-sm font-medium">
                              {batch.statistics.completed} concluído
                              {batch.statistics.completed !== 1 ? "s" : ""}
                            </span>
                          </div>
                        )}
                        {batch.statistics.cancelled > 0 && (
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-red-500" />
                            <span className="text-sm font-medium">
                              {batch.statistics.cancelled} cancelado
                              {batch.statistics.cancelled !== 1 ? "s" : ""}
                            </span>
                          </div>
                        )}
                        {batch.statistics.expired > 0 && (
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-orange-500" />
                            <span className="text-sm font-medium">
                              {batch.statistics.expired} expirado
                              {batch.statistics.expired !== 1 ? "s" : ""}
                            </span>
                          </div>
                        )}
                      </div>
                      <Button variant="ghost" size="sm" className="ml-auto">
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
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Página {currentPage} de {totalPages}
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                disabled={currentPage === 1 || isLoading}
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
