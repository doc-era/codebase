"use client";

import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";

interface CancellationPendingAlertProps {
  currentPeriodEnd: Date | null;
}

export function CancellationPendingAlert({
  currentPeriodEnd,
}: CancellationPendingAlertProps) {
  const formattedEndDate = currentPeriodEnd
    ? format(new Date(currentPeriodEnd), "dd 'de' MMMM 'de' yyyy", {
        locale: ptBR,
      })
    : "data não disponível";

  return (
    <Alert variant="default" className="border-orange-500 bg-orange-50">
      <AlertCircle className="h-4 w-4 text-orange-600" />
      <AlertTitle className="text-orange-900">Cancelamento Agendado</AlertTitle>
      <AlertDescription className="text-orange-800">
        <div className="space-y-2">
          <p>
            <strong>
              Sua assinatura será cancelada em {formattedEndDate}.
            </strong>
          </p>
          <p>
            Você continuará tendo acesso completo a todos os recursos até essa
            data. Após o término, sua assinatura será encerrada.
          </p>
          <p className="text-sm">
            Se você mudou de ideia, entre em contato com o suporte para reativar
            sua assinatura.
          </p>
        </div>
      </AlertDescription>
    </Alert>
  );
}
