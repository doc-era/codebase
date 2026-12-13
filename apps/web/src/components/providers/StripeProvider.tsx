"use client";

import { loadStripe } from "@stripe/stripe-js";
import { Elements } from "@stripe/react-stripe-js";
import type { StripeElementLocale } from "@stripe/stripe-js";
import { ReactNode } from "react";
import { useMemo } from "react";
import { env } from "next-runtime-env";
import { useLocale } from "next-intl";
import type { Locale } from "@doc-era/i18n";

// Interface language -> Stripe Elements locale
const STRIPE_LOCALES: Record<Locale, StripeElementLocale> = { "pt-BR": "pt-BR", en: "en" };

export const StripeProvider = ({ children }: { children: ReactNode }) => {
  // Stripe Elements ("pt-BR" / "en") follow the interface language
  const locale = useLocale();
  const stripePublishableKey = env("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY");

  const stripePromise = useMemo(
    () => loadStripe(stripePublishableKey || ""),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  if (!stripePromise) {
    return null;
  }

  return (
    <Elements
      key={locale}
      stripe={stripePromise}
      options={{
        locale: STRIPE_LOCALES[locale as Locale] ?? "pt-BR",
      }}
    >
      {children}
    </Elements>
  );
};
