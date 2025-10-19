"use client";

import { useParams } from "next/navigation";
import { useStorageUsageQuery } from "@/hooks/api/organizations/storage/use-storage-usage.query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { HardDrive, AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface StorageUsageCardProps {
  storageIncludedGB?: number; // Base storage included in plan (e.g., 100 GB)
  overagePricePerGB?: number; // Price per GB over the limit (e.g., 0.10)
}

export function StorageUsageCard({
  storageIncludedGB = 100,
  overagePricePerGB = 0.1,
}: StorageUsageCardProps) {
  const params = useParams();
  const orgId = params.orgId as string;

  const { data: storageData, isLoading } = useStorageUsageQuery(orgId);

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HardDrive className="h-5 w-5" />
            Uso de Armazenamento
          </CardTitle>
          <CardDescription>
            Carregando dados de armazenamento...
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-20 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!storageData) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HardDrive className="h-5 w-5" />
            Uso de Armazenamento
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">Nenhum dado disponível</p>
        </CardContent>
      </Card>
    );
  }

  const usedGB = storageData.storageGB;
  const percentageUsed = (usedGB / storageIncludedGB) * 100;
  const overageGB = Math.max(0, usedGB - storageIncludedGB);
  const estimatedOverageCost = overageGB * overagePricePerGB;
  const isOverLimit = usedGB > storageIncludedGB;
  const isNearLimit = percentageUsed > 80 && !isOverLimit;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <HardDrive className="h-5 w-5" />
          Uso de Armazenamento
        </CardTitle>
        <CardDescription>
          Acompanhe o uso de armazenamento da sua organização
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Storage Usage Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">
              {usedGB.toFixed(2)} GB de {storageIncludedGB} GB incluídos
            </span>
            <span className="font-medium">{percentageUsed.toFixed(0)}%</span>
          </div>
          <Progress
            value={Math.min(percentageUsed, 100)}
            className={
              isOverLimit ? "bg-red-100" : isNearLimit ? "bg-orange-100" : ""
            }
          />
        </div>

        {/* File Count */}
        <div className="text-sm text-muted-foreground">
          {storageData.fileCount.toLocaleString()} arquivo
          {storageData.fileCount !== 1 ? "s" : ""} armazenado
          {storageData.fileCount !== 1 ? "s" : ""}
        </div>

        {/* Near Limit Warning */}
        {isNearLimit && (
          <Alert className="border-orange-500 bg-orange-50">
            <AlertCircle className="h-4 w-4 text-orange-600" />
            <AlertDescription className="text-orange-800">
              Você está próximo do limite de armazenamento incluído. Considere
              limpar arquivos antigos ou esteja ciente de que cobranças
              adicionais podem ser aplicadas.
            </AlertDescription>
          </Alert>
        )}

        {/* Overage Alert */}
        {isOverLimit && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Você ultrapassou o limite de armazenamento em{" "}
              <span className="font-semibold">{overageGB.toFixed(2)} GB</span>.
              <br />
              Custo estimado de excedente este período:{" "}
              <span className="font-semibold">
                ${estimatedOverageCost.toFixed(2)}
              </span>
            </AlertDescription>
          </Alert>
        )}

        {/* Pricing Info */}
        <div className="rounded-lg bg-muted p-3 text-xs space-y-1">
          <p className="font-medium">Informações de Cobrança:</p>
          <p className="text-muted-foreground">
            • Primeiros {storageIncludedGB} GB: Incluídos no plano
          </p>
          <p className="text-muted-foreground">
            • Acima de {storageIncludedGB} GB: ${overagePricePerGB}/GB
          </p>
          <p className="text-muted-foreground">
            • A cobrança é calculada ao final do período de faturamento
          </p>
        </div>

        {/* Last Sync */}
        {storageData.lastSyncAt && (
          <p className="text-xs text-muted-foreground">
            Última atualização:{" "}
            {new Date(storageData.lastSyncAt).toLocaleString("pt-BR")}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
