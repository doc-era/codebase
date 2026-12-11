"use client";

import type { ReactNode } from "react";
import { format, differenceInDays } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { Badge, Callout, Panel, PanelHeader, type BadgeTone } from "@/components/de";
import { Subscription, SubscriptionStatus } from "@/types/subscription";

interface SubscriptionCardProps {
  subscription: Subscription;
}

const statusTones: Record<SubscriptionStatus, BadgeTone> = {
  trial: "info",
  active: "success",
  past_due: "warning",
  canceled: "danger",
  paused: "neutral",
};

const statusLabels: Record<SubscriptionStatus, string> = {
  trial: "Teste grátis",
  active: "Ativa",
  past_due: "Vencida",
  canceled: "Cancelada",
  paused: "Pausada",
};

function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "col-span-full" : undefined}>
      <dt className="text-de-ink-muted">{label}</dt>
      <dd className="m-0 mt-1">{children}</dd>
    </div>
  );
}

/** Current plan: status, active products, next charge and provider. */
export function SubscriptionCard({ subscription }: SubscriptionCardProps) {
  const dateLocale = useDateFnsLocale();
  const trialDaysRemaining =
    subscription.trialEndsAt && subscription.status === "trial"
      ? differenceInDays(new Date(subscription.trialEndsAt), new Date())
      : null;

  const products = subscription.products ?? [];

  return (
    <Panel aria-labelledby="subscription-status-title">
      <PanelHeader
        titleId="subscription-status-title"
        title="Status da assinatura"
        actions={<Badge tone={statusTones[subscription.status]}>{statusLabels[subscription.status]}</Badge>}
      />

      {subscription.status === "trial" && trialDaysRemaining !== null && (
        <div className="px-6 pt-5">
          <Callout
            tone="info"
            title={
              trialDaysRemaining > 0
                ? `${trialDaysRemaining} ${trialDaysRemaining === 1 ? "dia restante" : "dias restantes"} de trial`
                : "Trial finalizado hoje"
            }
          >
            {subscription.trialEndsAt &&
              `Termina em ${format(new Date(subscription.trialEndsAt), "dd 'de' MMMM", { locale: dateLocale })}`}
          </Callout>
        </div>
      )}

      <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] gap-x-6 gap-y-4 px-6 py-5 text-[13px] leading-[18px]">
        <Field label="Produtos ativos" wide>
          {products.length > 0 ? (
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {products.map((product) => (
                <li key={product.id}>
                  <Badge tone="neutral" dot={false} className="text-de-ink">
                    {product.name}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-de-ink-subtle">Nenhum produto ativo</span>
          )}
        </Field>

        {subscription.currentPeriodEnd && (
          <Field label="Próxima cobrança">
            <span className="font-medium tabular-nums">
              {format(new Date(subscription.currentPeriodEnd), "dd 'de' MMMM 'de' yyyy", { locale: dateLocale })}
            </span>
          </Field>
        )}

        {subscription.paymentProvider && (
          <Field label="Provedor de pagamento">
            <span className="font-medium capitalize">{subscription.paymentProvider}</span>
          </Field>
        )}
      </dl>
    </Panel>
  );
}
