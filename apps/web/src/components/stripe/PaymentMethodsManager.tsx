"use client";

import { useState } from "react";
import { CreditCard, Plus } from "lucide-react";
import { Button, Panel, PanelEmpty, PanelError, PanelHeader, SkeletonLine } from "@/components/de";
import { PaymentMethodRow } from "./PaymentMethodRow";
import { AddPaymentMethodForm } from "./AddPaymentMethodForm";
import { usePaymentMethodsQuery } from "@/hooks/api/stripe/use-payment-methods.query";

interface Props {
  orgId: string;
}

export const PaymentMethodsManager = ({ orgId }: Props) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const { data, isLoading, error, refetch, isRefetching } = usePaymentMethodsQuery(orgId);

  const paymentMethods = data?.paymentMethods || [];
  const hasPaymentMethods = paymentMethods.length > 0;
  const ready = !isLoading && !error;

  return (
    <div className="flex flex-col gap-4">
      <Panel aria-labelledby="payment-methods-title">
        <PanelHeader
          titleId="payment-methods-title"
          title="Métodos de pagamento"
          description="Gerencie seus cartões de crédito salvos."
          actions={
            ready &&
            hasPaymentMethods &&
            !showAddForm && (
              <Button size="sm" onClick={() => setShowAddForm(true)}>
                <Plus strokeWidth={1.75} aria-hidden="true" />
                Adicionar cartão
              </Button>
            )
          }
        />

        {isLoading ? (
          <div className="flex flex-col gap-3 p-5" aria-busy="true" aria-label="Carregando métodos de pagamento">
            <SkeletonLine className="h-12 w-full" />
            <SkeletonLine className="h-12 w-full" />
          </div>
        ) : error ? (
          <PanelError title="Não foi possível carregar os métodos de pagamento" onRetry={refetch} retrying={isRefetching} />
        ) : hasPaymentMethods ? (
          <ul className="m-0 list-none p-0">
            {paymentMethods.map((pm) => (
              <PaymentMethodRow key={pm.id} paymentMethod={pm} organizationId={orgId} />
            ))}
          </ul>
        ) : (
          <PanelEmpty icon={<CreditCard strokeWidth={1.75} />} title="Nenhum cartão cadastrado">
            Adicione um cartão para continuar usando nossos serviços.
          </PanelEmpty>
        )}

        {ready && !hasPaymentMethods && !showAddForm && (
          <div className="flex justify-center px-6 pb-8">
            <Button variant="primary" onClick={() => setShowAddForm(true)}>
              <Plus strokeWidth={1.75} aria-hidden="true" />
              Adicionar primeiro cartão
            </Button>
          </div>
        )}
      </Panel>

      {ready && showAddForm && (
        <AddPaymentMethodForm
          organizationId={orgId}
          onSuccess={() => setShowAddForm(false)}
          onCancel={() => setShowAddForm(false)}
        />
      )}
    </div>
  );
};
