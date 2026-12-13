"use client";

import { useState } from "react";
import { useStripe, useElements, CardElement } from "@stripe/react-stripe-js";
import { useActivateSubscriptionMutation } from "@/hooks/api/stripe/use-activate-subscription.mutation";
import { Loader2, CreditCard } from "lucide-react";
import { Button, Callout, Panel, PanelHeader } from "@/components/de";
import { CardField, FinePrint } from "./CardField";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { billingErrorMessage } from "./billing-error";

type Props = {
  orgId: string;
};

export const ActivateSubscriptionCard = ({ orgId }: Props) => {
  const t = useTranslations();
  const [isProcessing, setIsProcessing] = useState(false);
  const [cardComplete, setCardComplete] = useState(false);

  const stripe = useStripe();
  const elements = useElements();
  const activateSubscription = useActivateSubscriptionMutation();

  const handleActivateSubscription = async () => {
    if (!stripe || !elements) {
      toast.error(t("billing.card.stripeNotLoaded"));
      return;
    }

    const cardElement = elements.getElement(CardElement);
    if (!cardElement) {
      toast.error(t("billing.card.elementNotFound"));
      return;
    }

    if (!cardComplete) {
      toast.error(t("billing.card.incomplete"));
      return;
    }

    setIsProcessing(true);

    try {
      // Create payment method
      const { paymentMethod, error: pmError } =
        await stripe.createPaymentMethod({
          type: "card",
          card: cardElement,
        });

      if (pmError) {
        throw new Error(pmError.message);
      }

      if (!paymentMethod) {
        throw new Error(t("billing.card.createPaymentMethodError"));
      }

      // Activate subscription on backend
      const result = await activateSubscription.mutateAsync({
        organizationId: orgId,
        paymentMethodId: paymentMethod.id,
      });

      // Handle 3D Secure if needed

      if (
        result?.stripeSubscription?.latest_invoice?.confirmation_secret
          ?.client_secret
      ) {
        const { error: confirmError } = await stripe.confirmCardPayment(
          result.stripeSubscription.latest_invoice.confirmation_secret
            .client_secret
        );

        if (confirmError) {
          throw new Error(confirmError.message);
        }
      }

      toast.success(t("billing.activate.success"));

      // Clear card element
      cardElement.clear();
      setCardComplete(false);
    } catch (error: unknown) {
      toast.error(billingErrorMessage(error, t("billing.activate.error")));
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Panel aria-labelledby="activate-subscription-title">
      <PanelHeader
        titleId="activate-subscription-title"
        title={t("billing.activate.title")}
        description={t("billing.activate.description")}
      />
      <div className="flex flex-col gap-4 px-6 py-5">
        <Callout tone="info">
          {t("billing.activate.callout")}
        </Callout>

        <div className="max-w-[480px]">
          <CardField id="activate-card-element" complete={cardComplete} onChange={(e) => setCardComplete(e.complete)} />
        </div>

        <FinePrint
          items={[
            t("billing.activate.finePrint.secure"),
            t("billing.activate.finePrint.cancelAnytime"),
            t("billing.activate.finePrint.threeDSecure"),
          ]}
        />
      </div>
      <div className="flex justify-end border-t border-de-border bg-de-surface-sunken px-6 py-3.5">
        <Button
          variant="primary"
          onClick={handleActivateSubscription}
          disabled={isProcessing || !stripe || !cardComplete}
        >
          {isProcessing ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <CreditCard strokeWidth={1.75} aria-hidden="true" />
          )}
          {isProcessing ? t("billing.activate.processing") : t("billing.activate.submit")}
        </Button>
      </div>
    </Panel>
  );
};
