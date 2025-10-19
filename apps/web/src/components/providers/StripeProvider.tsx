"use client";

import { loadStripe } from "@stripe/stripe-js";
import { Elements } from "@stripe/react-stripe-js";
import { ReactNode } from "react";
import { useMemo } from "react";

// Initialize Stripe

export const StripeProvider = ({ children }: { children: ReactNode }) => {
  const stripePromise = useMemo(
    () => loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || ""),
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
