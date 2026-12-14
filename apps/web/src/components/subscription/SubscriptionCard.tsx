"use client";

import type { ReactNode } from "react";
import { format, differenceInDays } from "date-fns";
import { useTranslations } from "next-intl";
import type { MessageKey } from "@doc-era/i18n";
import { useProductText } from "@/i18n/use-product-text";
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

const statusLabels: Record<SubscriptionStatus, MessageKey> = {
  trial: "billing.subscription.status.trial",
  active: "billing.subscription.status.active",
  past_due: "billing.subscription.status.past_due",
  canceled: "billing.subscription.status.canceled",
  paused: "billing.subscription.status.paused",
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
  const t = useTranslations();
  const productText = useProductText();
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
        title={t("billing.subscription.title")}
        actions={<Badge tone={statusTones[subscription.status]}>{t(statusLabels[subscription.status])}</Badge>}
      />

      {subscription.status === "trial" && trialDaysRemaining !== null && (
        <div className="px-6 pt-5">
          <Callout
            tone="info"
            title={
              trialDaysRemaining > 0
                ? t("billing.subscription.trialDaysLeft", { days: trialDaysRemaining })
                : t("billing.subscription.trialEndsToday")
            }
          >
            {subscription.trialEndsAt &&
              t("billing.subscription.trialEnds", {
                date: format(new Date(subscription.trialEndsAt), "PPP", { locale: dateLocale }),
              })}
          </Callout>
        </div>
      )}

      <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] gap-x-6 gap-y-4 px-6 py-5 text-[13px] leading-[18px]">
        <Field label={t("billing.subscription.activeProducts")} wide>
          {products.length > 0 ? (
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {products.map((product) => (
                <li key={product.id}>
                  <Badge tone="neutral" dot={false} className="text-de-ink">
                    {productText.name(product)}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-de-ink-subtle">{t("billing.subscription.noActiveProducts")}</span>
          )}
        </Field>

        {subscription.currentPeriodEnd && (
          <Field label={t("billing.subscription.nextCharge")}>
            <span className="font-medium tabular-nums">
              {format(new Date(subscription.currentPeriodEnd), "PPP", { locale: dateLocale })}
            </span>
          </Field>
        )}

        {subscription.paymentProvider && (
          <Field label={t("billing.subscription.paymentProvider")}>
            <span className="font-medium capitalize">{subscription.paymentProvider}</span>
          </Field>
        )}
      </dl>
    </Panel>
  );
}
