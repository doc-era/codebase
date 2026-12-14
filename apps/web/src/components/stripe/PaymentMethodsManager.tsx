"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { CreditCard, Plus } from "lucide-react";
import { Button, Panel, PanelEmpty, PanelError, PanelHeader, SkeletonLine } from "@/components/de";
import { PaymentMethodRow } from "./PaymentMethodRow";
import { AddPaymentMethodForm } from "./AddPaymentMethodForm";
import { usePaymentMethodsQuery } from "@/hooks/api/stripe/use-payment-methods.query";

interface Props {
  orgId: string;
}

export const PaymentMethodsManager = ({ orgId }: Props) => {
  const t = useTranslations();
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
          title={t("billing.paymentMethods.title")}
          description={t("billing.paymentMethods.description")}
          actions={
            ready &&
            hasPaymentMethods &&
            !showAddForm && (
              <Button size="sm" onClick={() => setShowAddForm(true)}>
                <Plus strokeWidth={1.75} aria-hidden="true" />
                {t("billing.paymentMethods.add")}
              </Button>
            )
          }
        />

        {isLoading ? (
          <div className="flex flex-col gap-3 p-5" aria-busy="true" aria-label={t("billing.paymentMethods.loadingLabel")}>
            <SkeletonLine className="h-12 w-full" />
            <SkeletonLine className="h-12 w-full" />
          </div>
        ) : error ? (
          <PanelError title={t("billing.paymentMethods.loadError")} onRetry={refetch} retrying={isRefetching} />
        ) : hasPaymentMethods ? (
          <ul className="m-0 list-none p-0">
            {paymentMethods.map((pm) => (
              <PaymentMethodRow key={pm.id} paymentMethod={pm} organizationId={orgId} />
            ))}
          </ul>
        ) : (
          <PanelEmpty icon={<CreditCard strokeWidth={1.75} />} title={t("billing.paymentMethods.emptyTitle")}>
            {t("billing.paymentMethods.emptyBody")}
          </PanelEmpty>
        )}

        {ready && !hasPaymentMethods && !showAddForm && (
          <div className="flex justify-center px-6 pb-8">
            <Button variant="primary" onClick={() => setShowAddForm(true)}>
              <Plus strokeWidth={1.75} aria-hidden="true" />
              {t("billing.paymentMethods.addFirst")}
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
