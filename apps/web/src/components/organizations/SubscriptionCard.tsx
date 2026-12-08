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
  trial: "bg-de-brand-soft text-de-brand-ink",
  active: "bg-de-success-soft text-de-success",
  past_due: "bg-de-warning-soft text-de-warning",
  canceled: "bg-de-danger-soft text-de-danger",
  paused: "bg-de-surface-sunken text-de-ink",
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
          <div className="p-4 bg-de-brand-soft rounded-lg">
            <p className="text-sm font-medium text-de-brand-ink">
              {trialDaysRemaining > 0
                ? `${trialDaysRemaining} ${
                    trialDaysRemaining === 1 ? "dia restante" : "dias restantes"
                  } de trial`
                : "Trial finalizado hoje"}
            </p>
            {subscription.trialEndsAt && (
              <p className="text-xs text-de-brand-ink mt-1">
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
