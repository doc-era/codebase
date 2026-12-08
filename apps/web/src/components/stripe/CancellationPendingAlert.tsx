"use client";

import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Callout } from "@/components/de";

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
    <Callout tone="warning" title="Cancelamento agendado">
      <p className="m-0">
        <strong>Sua assinatura será cancelada em {formattedEndDate}.</strong> Você continuará tendo acesso completo a
        todos os recursos até essa data. Após o término, sua assinatura será encerrada.
      </p>
      <p className="m-0 mt-1">
        Se você mudou de ideia, entre em contato com o suporte para reativar sua assinatura.
      </p>
    </Callout>
  );
}
