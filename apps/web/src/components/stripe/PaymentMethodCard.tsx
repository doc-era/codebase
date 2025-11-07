"use client";

import { useState } from "react";
import { PaymentMethod } from "@/types/payment-method";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { CreditCard, Check, Trash2, Star } from "lucide-react";
import { toast } from "sonner";
import { useSetDefaultPaymentMethodMutation } from "@/hooks/api/stripe/use-set-default-payment-method.mutation";
import { useRemovePaymentMethodMutation } from "@/hooks/api/stripe/use-remove-payment-method.mutation";

interface Props {
  paymentMethod: PaymentMethod;
  organizationId: string;
}

// Card brand icons mapping
const getCardBrandName = (brand: string): string => {
  const brandMap: Record<string, string> = {
    visa: "Visa",
    mastercard: "Mastercard",
    amex: "American Express",
    discover: "Discover",
    diners: "Diners Club",
    jcb: "JCB",
    unionpay: "UnionPay",
  };
  return brandMap[brand.toLowerCase()] || brand.toUpperCase();
};

export const PaymentMethodCard = ({ paymentMethod, organizationId }: Props) => {
  const [isRemoving, setIsRemoving] = useState(false);
  const [isSetting, setIsSetting] = useState(false);

  const setDefaultMutation = useSetDefaultPaymentMethodMutation();
  const removeMutation = useRemovePaymentMethodMutation();

  const handleSetDefault = async () => {
    setIsSetting(true);
    try {
      await setDefaultMutation.mutateAsync({
        organizationId,
        paymentMethodId: paymentMethod.id,
      });
      toast.success("Cartão definido como padrão");
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Erro ao definir cartão como padrão";
      toast.error(errorMessage);
    } finally {
      setIsSetting(false);
    }
  };

  const handleRemove = async () => {
    setIsRemoving(true);
    try {
      await removeMutation.mutateAsync({
        organizationId,
        paymentMethodId: paymentMethod.id,
      });
      toast.success("Cartão removido com sucesso");
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Erro ao remover cartão";
      toast.error(errorMessage);
    } finally {
      setIsRemoving(false);
    }
  };

  return (
    <Card className={paymentMethod.isDefault ? "border-primary" : ""}>
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 flex-1">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
              <CreditCard className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <p className="font-medium">
                  {getCardBrandName(paymentMethod.card.brand)} ••••{" "}
                  {paymentMethod.card.last4}
                </p>
                {paymentMethod.isDefault && (
                  <Badge variant="default" className="flex items-center gap-1">
                    <Check className="h-3 w-3" />
                    Ativo
                  </Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                Expira em {String(paymentMethod.card.expMonth).padStart(2, "0")}/
                {paymentMethod.card.expYear}
              </p>
            </div>
          </div>

          {!paymentMethod.isDefault && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleSetDefault}
                disabled={isSetting}
              >
                <Star className="h-4 w-4 mr-1" />
                Definir como padrão
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={isRemoving}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Remover cartão</AlertDialogTitle>
                    <AlertDialogDescription>
                      Tem certeza que deseja remover este cartão? Esta ação não
                      pode ser desfeita.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleRemove}
                      className="bg-destructive hover:bg-destructive/90"
                    >
                      Remover
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

