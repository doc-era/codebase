"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Subscription, SubscriptionStatus } from "@/types/subscription";
import { format, differenceInDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CreditCard, Package, Calendar } from "lucide-react";

interface SubscriptionCardProps {
  subscription: Subscription;
}

const statusColors: Record<SubscriptionStatus, string> = {
  trial: "bg-blue-100 text-blue-800",
  active: "bg-green-100 text-green-800",
  past_due: "bg-yellow-100 text-yellow-800",
  canceled: "bg-red-100 text-red-800",
  paused: "bg-gray-100 text-gray-800",
};

const statusLabels: Record<SubscriptionStatus, string> = {
  trial: "Trial",
  active: "Ativa",
  past_due: "Vencida",
  canceled: "Cancelada",
  paused: "Pausada",
};

export function SubscriptionCard({ subscription }: SubscriptionCardProps) {
  const trialDaysRemaining =
    subscription.trialEndsAt && subscription.status === "trial"
      ? differenceInDays(new Date(subscription.trialEndsAt), new Date())
      : null;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Status da Assinatura
          </CardTitle>
          <Badge className={statusColors[subscription.status]}>
            {statusLabels[subscription.status]}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {subscription.status === "trial" && trialDaysRemaining !== null && (
          <div className="p-4 bg-blue-50 rounded-lg">
            <p className="text-sm font-medium text-blue-900">
              {trialDaysRemaining > 0
                ? `${trialDaysRemaining} ${
                    trialDaysRemaining === 1 ? "dia restante" : "dias restantes"
                  } de trial`
                : "Trial finalizado hoje"}
            </p>
            {subscription.trialEndsAt && (
              <p className="text-xs text-blue-700 mt-1">
                Termina em{" "}
                {format(new Date(subscription.trialEndsAt), "dd 'de' MMMM", {
                  locale: ptBR,
                })}
              </p>
            )}
          </div>
        )}

        <div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
            <Package className="h-4 w-4" />
            <span>Produtos Ativos</span>
          </div>
          <div className="space-y-1">
            {subscription.products && subscription.products.length > 0 ? (
              subscription.products.map((product) => (
                <div
                  key={product.id}
                  className="flex items-center justify-between p-2 bg-muted rounded"
                >
                  <span className="text-sm font-medium">{product.name}</span>
                  <span className="text-xs text-muted-foreground">
                    Quantidade: {product.SubscriptionProduct.quantity}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">
                Nenhum produto ativo
              </p>
            )}
          </div>
        </div>

        {subscription.currentPeriodEnd && (
          <div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
              <Calendar className="h-4 w-4" />
              <span>Próxima Cobrança</span>
            </div>
            <p className="text-sm font-medium">
              {format(
                new Date(subscription.currentPeriodEnd),
                "dd 'de' MMMM 'de' yyyy",
                { locale: ptBR }
              )}
            </p>
          </div>
        )}

        {subscription.paymentProvider && (
          <div>
            <p className="text-sm text-muted-foreground">
              Provedor de Pagamento
            </p>
            <p className="text-sm font-medium capitalize">
              {subscription.paymentProvider}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
