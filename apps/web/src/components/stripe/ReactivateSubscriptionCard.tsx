"use client";

import { Callout, Panel, PanelHeader } from "@/components/de";
import { FinePrint } from "./CardField";

export function ReactivateSubscriptionCard() {
  return (
    <Panel aria-labelledby="reactivate-subscription-title">
      <PanelHeader
        titleId="reactivate-subscription-title"
        title="Assinatura cancelada"
        description="Sua assinatura foi cancelada. Você pode reativar a qualquer momento."
      />
      <div className="flex flex-col gap-4 px-6 py-5">
        <Callout tone="info" title="Como reativar sua assinatura">
          <ol className="m-0 flex list-decimal flex-col gap-0.5 pl-4">
            <li>Selecione os produtos desejados na seção abaixo</li>
            <li>Configure seu método de pagamento</li>
            <li>Clique em &quot;Ativar assinatura&quot;</li>
          </ol>
        </Callout>

        <FinePrint
          items={[
            "Seus dados foram mantidos e estarão disponíveis após reativação",
            "Você pode escolher novos produtos ou manter os anteriores",
            "A cobrança ocorrerá após o período de trial (se aplicável)",
          ]}
        />
      </div>
    </Panel>
  );
}
