"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { RefreshCw, CheckCircle2, AlertCircle, Info } from "lucide-react";
import { useSyncProductsMutation } from "@/hooks/api/admin/stripe/use-sync-products.mutation";
import { toast } from "sonner";

export function StripeSyncCard() {
  const [syncResult, setSyncResult] = useState<{
    success: boolean;
    message: string;
    productsCreated: number;
    productsUpdated: number;
    productsTotal: number;
  } | null>(null);

  const syncMutation = useSyncProductsMutation();

  const handleSync = async () => {
    setSyncResult(null);

    try {
      const result = await syncMutation.mutateAsync();
      setSyncResult(result);
      toast.success("Sincronização concluída com sucesso!");
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error && "response" in error
          ? (error as { response?: { data?: { message?: string } } }).response
              ?.data?.message
          : undefined;
      toast.error(errorMessage || "Erro ao sincronizar produtos");
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <RefreshCw className="h-5 w-5" />
          Sincronizar Produtos do Stripe
        </CardTitle>
        <CardDescription>
          Importe produtos do Stripe para o sistema local
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            Esta ação irá buscar todos os produtos ativos no Stripe e
            criar/atualizar os produtos locais. Os produtos devem ter{" "}
            <code className="text-xs bg-muted px-2 py-1 rounded">
              metadata.slug
            </code>{" "}
            configurado no Stripe.
          </AlertDescription>
        </Alert>

        {syncResult && (
          <Alert
            variant={syncResult.success ? "default" : "destructive"}
            className={syncResult.success ? "border-green-500" : ""}
          >
            {syncResult.success ? (
              <CheckCircle2 className="h-4 w-4 text-green-600" />
            ) : (
              <AlertCircle className="h-4 w-4" />
            )}
            <AlertDescription>
              <p className="font-semibold">{syncResult.message}</p>
              {syncResult.success && (
                <div className="mt-2 text-sm space-y-1">
                  <p>
                    • Total de produtos no Stripe: {syncResult.productsTotal}
                  </p>
                  <p>• Produtos criados: {syncResult.productsCreated}</p>
                  <p>• Produtos atualizados: {syncResult.productsUpdated}</p>
                </div>
              )}
            </AlertDescription>
          </Alert>
        )}

        <Button
          onClick={handleSync}
          disabled={syncMutation.isPending}
          className="w-full"
        >
          {syncMutation.isPending ? (
            <>
              <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
              Sincronizando...
            </>
          ) : (
            <>
              <RefreshCw className="mr-2 h-4 w-4" />
              Sincronizar Produtos
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
