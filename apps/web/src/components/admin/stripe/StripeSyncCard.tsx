"use client";

import { useState } from "react";
import { RefreshCw, CheckCircle2, AlertCircle, Info } from "lucide-react";
import { Button, Panel, PanelHeader } from "@/components/de";
import { useSyncProductsMutation } from "@/hooks/api/admin/stripe/use-sync-products.mutation";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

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
    <Panel aria-label="Sincronizar Produtos do Stripe">
      <PanelHeader
        title="Sincronizar Produtos do Stripe"
        description="Importe produtos do Stripe para o sistema local"
        actions={
          <Button size="sm" onClick={handleSync} disabled={syncMutation.isPending}>
            <RefreshCw className={cn(syncMutation.isPending && "animate-spin")} strokeWidth={1.75} aria-hidden="true" />
            {syncMutation.isPending ? "Sincronizando..." : "Sincronizar Produtos"}
          </Button>
        }
      />
      <div className="flex flex-col gap-3 px-6 py-4">
        <div className="flex gap-3 rounded-de-md bg-de-surface-sunken px-4 py-3 text-[13px] leading-[18px] text-de-ink-muted">
          <Info className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <p className="m-0">
            Esta ação irá buscar todos os produtos ativos no Stripe e criar/atualizar os produtos locais. Os produtos
            devem ter{" "}
            <code className="rounded-de-xs bg-de-surface px-1.5 py-0.5 font-de-mono text-xs">metadata.slug</code>{" "}
            configurado no Stripe.
          </p>
        </div>

        {syncResult && (
          <div
            role={syncResult.success ? "status" : "alert"}
            className={cn(
              "flex gap-3 rounded-de-md px-4 py-3 text-[13px] leading-[18px] text-de-ink",
              syncResult.success ? "bg-de-success-soft" : "bg-de-danger-soft"
            )}
          >
            {syncResult.success ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-de-success" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-de-danger" strokeWidth={1.75} aria-hidden="true" />
            )}
            <div className="min-w-0 flex-1">
              <p className="m-0 font-semibold">{syncResult.message}</p>
              {syncResult.success && (
                <ul className="m-0 mt-1 list-none p-0">
                  <li>Total de produtos no Stripe: {syncResult.productsTotal}</li>
                  <li>Produtos criados: {syncResult.productsCreated}</li>
                  <li>Produtos atualizados: {syncResult.productsUpdated}</li>
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </Panel>
  );
}
