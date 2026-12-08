"use client";

import { useState } from "react";
import { useStripe, useElements, CardElement } from "@stripe/react-stripe-js";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Loader2, CreditCard, CheckCircle2, X } from "lucide-react";
import { toast } from "sonner";
import { useAddPaymentMethodMutation } from "@/hooks/api/stripe/use-add-payment-method.mutation";

const CARD_ELEMENT_OPTIONS = {
  style: {
    base: {
      fontSize: "16px",
      color: "#424770",
      "::placeholder": {
        color: "#aab7c4",
      },
      fontFamily: "system-ui, sans-serif",
    },
    invalid: {
      color: "#9e2146",
    },
  },
  hidePostalCode: false,
};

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
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Adicionar Novo Cartão
          </CardTitle>
          {onCancel && (
            <Button variant="ghost" size="sm" onClick={onCancel}>
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Card Element */}
          <div className="space-y-2">
            <Label htmlFor="card-element">Dados do Cartão</Label>
            <div
              id="card-element"
              className="border rounded-md p-3 bg-background"
            >
              <CardElement
                options={CARD_ELEMENT_OPTIONS}
                onChange={(e) => setCardComplete(e.complete)}
              />
            </div>
            {cardComplete && (
              <div className="flex items-center gap-2 text-sm text-de-success">
                <CheckCircle2 className="h-4 w-4" />
                <span>Cartão válido</span>
              </div>
            )}
          </div>

          {/* Set as default checkbox */}
          <div className="flex items-center space-x-2">
            <Checkbox
              id="set-default"
              checked={setAsDefault}
              onCheckedChange={(checked) => setSetAsDefault(checked === true)}
            />
            <Label
              htmlFor="set-default"
              className="text-sm font-normal cursor-pointer"
            >
              Definir como método de pagamento padrão
            </Label>
          </div>

          <div className="text-xs text-muted-foreground space-y-1">
            <p>• Seus dados são criptografados e seguros</p>
            <p>• Você pode remover o cartão a qualquer momento</p>
          </div>

          <div className="flex gap-2">
            {onCancel && (
              <Button
                type="button"
                variant="outline"
                onClick={onCancel}
                disabled={isProcessing}
                className="flex-1"
              >
                Cancelar
              </Button>
            )}
            <Button
              type="submit"
              disabled={isProcessing || !stripe || !cardComplete}
              className="flex-1"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processando...
                </>
              ) : (
                <>
                  <CreditCard className="mr-2 h-4 w-4" />
                  Adicionar Cartão
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
};

