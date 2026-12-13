"use client";

import { useState } from "react";
import { useStripe, useElements, CardElement } from "@stripe/react-stripe-js";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, CreditCard, X } from "lucide-react";
import { Button, Panel, PanelHeader } from "@/components/de";
import { iconButtonClass } from "@/components/customers/ui";
import { CardField, FinePrint } from "./CardField";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { billingErrorMessage } from "./billing-error";
import { useAddPaymentMethodMutation } from "@/hooks/api/stripe/use-add-payment-method.mutation";

interface Props {
  organizationId: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export const AddPaymentMethodForm = ({
  organizationId,
  onSuccess,
  onCancel,
}: Props) => {
  const t = useTranslations();
  const [isProcessing, setIsProcessing] = useState(false);
  const [cardComplete, setCardComplete] = useState(false);
  const [setAsDefault, setSetAsDefault] = useState(false);

  const stripe = useStripe();
  const elements = useElements();
  const addPaymentMethod = useAddPaymentMethodMutation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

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

      // Add payment method to backend
      await addPaymentMethod.mutateAsync({
        organizationId,
        paymentMethodId: paymentMethod.id,
        setAsDefault,
      });

      toast.success(t("billing.addCard.success"));

      // Clear card element
      cardElement.clear();
      setCardComplete(false);
      setSetAsDefault(false);

      // Call success callback
      onSuccess?.();
    } catch (error: unknown) {
      toast.error(billingErrorMessage(error, t("billing.addCard.error")));
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Panel aria-labelledby="add-payment-method-title">
      <PanelHeader
        size="sm"
        titleId="add-payment-method-title"
        title={t("billing.addCard.title")}
        actions={
          onCancel && (
            <button type="button" onClick={onCancel} aria-label={t("billing.addCard.close")} className={iconButtonClass}>
              <X strokeWidth={1.75} aria-hidden="true" />
            </button>
          )
        }
      />
      <form onSubmit={handleSubmit}>
        <div className="flex flex-col gap-4 px-5 py-5">
          <div className="max-w-[480px]">
            <CardField id="card-element" complete={cardComplete} onChange={(e) => setCardComplete(e.complete)} />
          </div>

          <div className="flex items-center gap-2">
            <Checkbox
              id="set-default"
              checked={setAsDefault}
              onCheckedChange={(checked) => setSetAsDefault(checked === true)}
            />
            <label htmlFor="set-default" className="cursor-pointer text-[13px] leading-[18px] text-de-ink">
              {t("billing.addCard.setDefault")}
            </label>
          </div>

          <FinePrint
            items={[t("billing.addCard.finePrint.secure"), t("billing.addCard.finePrint.removeAnytime")]}
          />
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-de-border bg-de-surface-sunken px-5 py-3.5">
          {onCancel && (
            <Button variant="ghost" onClick={onCancel} disabled={isProcessing}>
              {t("billing.addCard.cancel")}
            </Button>
          )}
          <Button type="submit" variant="primary" disabled={isProcessing || !stripe || !cardComplete}>
            {isProcessing ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <CreditCard strokeWidth={1.75} aria-hidden="true" />
            )}
            {isProcessing ? t("billing.addCard.processing") : t("billing.addCard.submit")}
          </Button>
        </div>
      </form>
    </Panel>
  );
};
