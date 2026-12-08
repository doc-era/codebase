"use client";

import { useState } from "react";
import { useStripe, useElements, CardElement } from "@stripe/react-stripe-js";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, CreditCard, X } from "lucide-react";
import { Button, Panel, PanelHeader } from "@/components/de";
import { iconButtonClass } from "@/components/customers/ui";
import { CardField, FinePrint } from "./CardField";
import { toast } from "sonner";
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
  const [isProcessing, setIsProcessing] = useState(false);
  const [cardComplete, setCardComplete] = useState(false);
  const [setAsDefault, setSetAsDefault] = useState(false);

  const stripe = useStripe();
  const elements = useElements();
  const addPaymentMethod = useAddPaymentMethodMutation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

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

      // Add payment method to backend
      await addPaymentMethod.mutateAsync({
        organizationId,
        paymentMethodId: paymentMethod.id,
        setAsDefault,
      });

      toast.success("Cartão adicionado com sucesso!");

      // Clear card element
      cardElement.clear();
      setCardComplete(false);
      setSetAsDefault(false);

      // Call success callback
      onSuccess?.();
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Erro ao adicionar cartão";
      toast.error(errorMessage);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Panel aria-labelledby="add-payment-method-title">
      <PanelHeader
        size="sm"
        titleId="add-payment-method-title"
        title="Adicionar novo cartão"
        actions={
          onCancel && (
            <button type="button" onClick={onCancel} aria-label="Fechar" className={iconButtonClass}>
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
              Definir como método de pagamento padrão
            </label>
          </div>

          <FinePrint
            items={["Seus dados são criptografados e seguros", "Você pode remover o cartão a qualquer momento"]}
          />
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-de-border bg-de-surface-sunken px-5 py-3.5">
          {onCancel && (
            <Button variant="ghost" onClick={onCancel} disabled={isProcessing}>
              Cancelar
            </Button>
          )}
          <Button type="submit" variant="primary" disabled={isProcessing || !stripe || !cardComplete}>
            {isProcessing ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <CreditCard strokeWidth={1.75} aria-hidden="true" />
            )}
            {isProcessing ? "Processando…" : "Adicionar cartão"}
          </Button>
        </div>
      </form>
    </Panel>
  );
};
