"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CreditCard, Plus, Info } from "lucide-react";
import { PaymentMethodCard } from "./PaymentMethodCard";
import { AddPaymentMethodForm } from "./AddPaymentMethodForm";
import { usePaymentMethodsQuery } from "@/hooks/api/stripe/use-payment-methods.query";

interface Props {
  orgId: string;
}

export const PaymentMethodsManager = ({ orgId }: Props) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const { data, isLoading, error } = usePaymentMethodsQuery(orgId);

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Métodos de Pagamento
          </CardTitle>
          <CardDescription>
            Gerencie seus cartões de crédito salvos
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Métodos de Pagamento
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Alert variant="destructive">
            <AlertDescription>
              Erro ao carregar métodos de pagamento. Tente novamente.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  const paymentMethods = data?.paymentMethods || [];
  const hasPaymentMethods = paymentMethods.length > 0;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-5 w-5" />
                Métodos de Pagamento
              </CardTitle>
              <CardDescription>
                Gerencie seus cartões de crédito salvos
              </CardDescription>
            </div>
            {hasPaymentMethods && !showAddForm && (
              <Button onClick={() => setShowAddForm(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Adicionar Cartão
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {!hasPaymentMethods && !showAddForm && (
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                Você ainda não possui nenhum método de pagamento cadastrado.
                Adicione um cartão para continuar usando nossos serviços.
              </AlertDescription>
            </Alert>
          )}

          {hasPaymentMethods && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {paymentMethods.map((pm) => (
                <PaymentMethodCard
                  key={pm.id}
                  paymentMethod={pm}
                  organizationId={orgId}
                />
              ))}
            </div>
          )}

          {!hasPaymentMethods && !showAddForm && (
            <Button onClick={() => setShowAddForm(true)} className="w-full">
              <Plus className="h-4 w-4 mr-2" />
              Adicionar Primeiro Cartão
            </Button>
          )}
        </CardContent>
      </Card>

      {showAddForm && (
        <AddPaymentMethodForm
          organizationId={orgId}
          onSuccess={() => setShowAddForm(false)}
          onCancel={() => setShowAddForm(false)}
        />
      )}
    </div>
  );
};
