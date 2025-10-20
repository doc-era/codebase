"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Info, RefreshCcw } from "lucide-react";

export function ReactivateSubscriptionCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <RefreshCcw className="h-5 w-5" />
          Assinatura Cancelada
        </CardTitle>
        <CardDescription>
          Sua assinatura foi cancelada. Você pode reativar a qualquer momento.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            <strong>Como reativar sua assinatura:</strong>
            <ol className="mt-2 space-y-1 list-decimal list-inside">
              <li>Selecione os produtos desejados na seção abaixo</li>
              <li>Configure seu método de pagamento</li>
              <li>Clique em &quot;Ativar Assinatura&quot;</li>
            </ol>
          </AlertDescription>
        </Alert>

        <div className="text-sm text-muted-foreground space-y-1">
          <p>
            • Seus dados foram mantidos e estarão disponíveis após reativação
          </p>
          <p>• Você pode escolher novos produtos ou manter os anteriores</p>
          <p>• A cobrança ocorrerá após o período de trial (se aplicável)</p>
        </div>
      </CardContent>
    </Card>
  );
}
