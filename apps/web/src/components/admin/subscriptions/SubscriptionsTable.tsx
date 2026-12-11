"use client";

import { CreditCard } from "lucide-react";
import { Badge, type BadgeTone, PanelEmpty } from "@/components/de";
import { linkClass, tdClass, thClass } from "@/components/customers/ui";
import { Subscription, SubscriptionStatus } from "@/types/subscription";
import { format } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import Link from "next/link";

interface SubscriptionsTableProps {
  subscriptions: Subscription[];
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

export function SubscriptionsTable({ subscriptions }: SubscriptionsTableProps) {
  const dateLocale = useDateFnsLocale();
  if (subscriptions.length === 0) {
    return <PanelEmpty icon={<CreditCard strokeWidth={1.75} />} title="Nenhuma assinatura encontrada" />;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className={thClass}>Organização</th>
            <th className={thClass}>Status</th>
            <th className={thClass}>Produtos</th>
            <th className={thClass}>Trial</th>
            <th className={thClass}>Próximo Período</th>
            <th className={thClass}>
              <span className="sr-only">Ações</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {subscriptions.map((subscription) => (
            <tr key={subscription.id} className="hover:bg-de-surface-hover">
              <td className={`${tdClass} font-medium`}>{subscription.organization?.name || "-"}</td>
              <td className={tdClass}>
                <Badge tone={statusTones[subscription.status]}>{statusLabels[subscription.status]}</Badge>
              </td>
              <td className={`${tdClass} text-de-ink-muted`}>{subscription.products?.length || 0} produto(s)</td>
              <td className={`${tdClass} text-de-ink-muted`}>
                {subscription.trialEndsAt
                  ? format(new Date(subscription.trialEndsAt), "P", {
                      locale: dateLocale,
                    })
                  : "-"}
              </td>
              <td className={`${tdClass} text-de-ink-muted`}>
                {subscription.currentPeriodEnd
                  ? format(new Date(subscription.currentPeriodEnd), "P", { locale: dateLocale })
                  : "-"}
              </td>
              <td className={`${tdClass} text-right`}>
                <Link
                  href={`/admin/dashboard/subscriptions/${subscription.id}`}
                  className={`${linkClass} text-de-brand-ink`}
                >
                  Ver detalhes
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
