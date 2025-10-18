"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useStripe, useElements, CardElement } from "@stripe/react-stripe-js";
import { useActivateSubscriptionMutation } from "@/hooks/api/stripe/use-activate-subscription.mutation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, CreditCard, Info, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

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

export function ActivateSubscriptionCard() {
  const params = useParams();
  const orgId = params.orgId as string;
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
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CreditCard className="h-5 w-5" />
          Ativar Assinatura
        </CardTitle>
        <CardDescription>
          Configure seu método de pagamento para ativar os produtos selecionados
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            Adicione um método de pagamento para ativar sua assinatura. O
            período de teste será mantido e você só será cobrado após o término
            do trial.
          </AlertDescription>
        </Alert>

        {/* Card Element */}
        <div className="space-y-2">
          <label className="text-sm font-medium">Dados do Cartão</label>
          <div className="border rounded-md p-3 bg-background">
            <CardElement
              options={CARD_ELEMENT_OPTIONS}
              onChange={(e) => setCardComplete(e.complete)}
            />
          </div>
          {cardComplete && (
            <div className="flex items-center gap-2 text-sm text-green-600">
              <CheckCircle2 className="h-4 w-4" />
              <span>Cartão válido</span>
            </div>
          )}
        </div>

        <div className="text-xs text-muted-foreground space-y-1">
          <p>• Seus dados são criptografados e seguros</p>
          <p>• Você pode cancelar a qualquer momento</p>
          <p>• Suporte a 3D Secure para maior segurança</p>
        </div>

        <Button
          onClick={handleActivateSubscription}
          disabled={isProcessing || !stripe || !cardComplete}
          className="w-full"
        >
          {isProcessing ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Processando...
            </>
          ) : (
            <>
              <CreditCard className="mr-2 h-4 w-4" />
              Ativar Assinatura
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
