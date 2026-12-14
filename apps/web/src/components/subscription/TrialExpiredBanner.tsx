"use client";

import Link from "next/link";
import { Clock } from "lucide-react";
import { useTranslations } from "next-intl";

interface TrialExpiredBannerProps {
  orgId: string;
  /** The member can activate the subscription (billing.manage). */
  canActivate: boolean;
}

/**
 * Persistent banner while the free trial is over: everything can still be
 * viewed and downloaded, but nothing can be changed until the subscription
 * is activated.
 */
export function TrialExpiredBanner({ orgId, canActivate }: TrialExpiredBannerProps) {
  const t = useTranslations();
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-de-warning/40 bg-de-warning-soft px-4 py-2.5 text-center font-de-sans text-[13px] leading-[18px] text-de-ink"
    >
      <Clock className="size-4 shrink-0 text-de-warning" strokeWidth={1.75} aria-hidden="true" />
      <span className="font-medium">
        {t("org.subscription.trialBanner.message")}
      </span>
      {canActivate ? (
        <Link
          href={`/dashboard/${orgId}/settings/subscription`}
          className="font-semibold text-de-ink underline underline-offset-2 hover:no-underline"
        >
          {t("org.subscription.trialBanner.activate")}
        </Link>
      ) : (
        <span className="text-de-ink-muted">{t("org.subscription.trialBanner.askAdmin")}</span>
      )}
    </div>
  );
}
