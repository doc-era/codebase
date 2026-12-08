"use client";

import { useState } from "react";
import { useStripe, useElements, CardElement } from "@stripe/react-stripe-js";
import { useActivateSubscriptionMutation } from "@/hooks/api/stripe/use-activate-subscription.mutation";
import { Loader2, CreditCard } from "lucide-react";
import { Button, Callout, Panel, PanelHeader } from "@/components/de";
import { CardField, FinePrint } from "./CardField";
import { toast } from "sonner";

type Props = {
  orgId: string;
};

export const ActivateSubscriptionCard = ({ orgId }: Props) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [cardComplete, setCardComplete] = useState(false);

  const stripe = useStripe();
  const elements = useElements();
  const activateSubscription = useActivateSubscriptionMutation();

  const handleActivateSubscription = async () => {
    if (!stripe || !elements) {
      toast.error("Stripe não está carregado ainda. Tente novamente.");
      return;
    }

    const cardElement = elements.getElement(CardElement);
    if (!cardElement) {
      toast.error("Elemento do cartão não encontrado.");
      return;
    }

    if (!cardComplete) {
      toast.error("Por favor, preencha todos os dados do cartão.");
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
        throw new Error("Erro ao criar método de pagamento");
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

      toast.success("Assinatura ativada com sucesso! 🎉");

      // Clear card element
      cardElement.clear();
      setCardComplete(false);
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Erro ao ativar assinatura";
      toast.error(errorMessage);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Panel aria-labelledby="activate-subscription-title">
      <PanelHeader
        titleId="activate-subscription-title"
        title="Ativar assinatura"
        description="Configure seu método de pagamento para ativar os produtos selecionados."
      />
      <div className="flex flex-col gap-4 px-6 py-5">
        <Callout tone="info">
          Adicione um método de pagamento para ativar sua assinatura. O período de teste será mantido e você só será
          cobrado após o término do trial.
        </Callout>

        <div className="max-w-[480px]">
          <CardField id="activate-card-element" complete={cardComplete} onChange={(e) => setCardComplete(e.complete)} />
        </div>

        <FinePrint
          items={[
            "Seus dados são criptografados e seguros",
            "Você pode cancelar a qualquer momento",
            "Suporte a 3D Secure para maior segurança",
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
          {isProcessing ? "Processando…" : "Ativar assinatura"}
        </Button>
      </div>
    </Panel>
  );
};
