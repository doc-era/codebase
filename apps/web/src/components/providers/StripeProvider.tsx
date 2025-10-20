"use client";

import { loadStripe } from "@stripe/stripe-js";
import { Elements } from "@stripe/react-stripe-js";
import { ReactNode } from "react";
import { useMemo } from "react";
import { env } from "next-runtime-env";

// Initialize Stripe

export const StripeProvider = ({ children }: { children: ReactNode }) => {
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
      stripe={stripePromise}
      options={{
        locale: "pt-BR",
      }}
    >
      {children}
    </Elements>
  );
};
