"use client";

import { useEffect, useState } from "react";
import { CardElement } from "@stripe/react-stripe-js";
import type { StripeCardElementChangeEvent, StripeCardElementOptions } from "@stripe/stripe-js";
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { labelClass } from "@/components/customers/ui";

/**
 * Stripe renders the card input in an iframe, so it can't read our CSS
 * variables: copy the Doc Era ink/placeholder/danger colours into its options
 * (and re-read them when the theme changes).
 */
function readOptions(): StripeCardElementOptions {
  const css = typeof window === "undefined" ? null : getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) => css?.getPropertyValue(name).trim() || fallback;
  return {
    style: {
      base: {
        fontSize: "14px",
        lineHeight: "20px",
        color: v("--de-ink", "#0d1430"),
        iconColor: v("--de-ink-muted", "#47506e"),
        "::placeholder": { color: v("--de-ink-subtle", "#5f6886") },
        // The iframe can't load the app's web fonts.
        fontFamily: '"Segoe UI", system-ui, sans-serif',
      },
      invalid: { color: v("--de-danger", "#b0261b"), iconColor: v("--de-danger", "#b0261b") },
    },
    hidePostalCode: false,
  };
}

function useCardElementOptions() {
  const [options, setOptions] = useState<StripeCardElementOptions>(readOptions);
  useEffect(() => {
    const observer = new MutationObserver(() => setOptions(readOptions()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
    return () => observer.disconnect();
  }, []);
  return options;
}

/** Card number / expiry / CVC field in the Doc Era input style. */
export function CardField({
  id,
  complete,
  onChange,
}: {
  id: string;
  complete: boolean;
  onChange: (event: StripeCardElementChangeEvent) => void;
}) {
  const t = useTranslations();
  const options = useCardElementOptions();
  return (
    <div className="flex flex-col gap-1.5">
      <span id={`${id}-label`} className={labelClass}>
        {t("billing.card.fieldLabel")}
      </span>
      <div
        id={id}
        role="group"
        aria-labelledby={`${id}-label`}
        className="rounded-de-md border border-de-border-strong bg-de-surface px-3 py-2 transition-colors hover:border-de-ink-muted focus-within:border-de-focus-ring focus-within:outline-2 focus-within:outline-de-focus-ring"
      >
        <CardElement options={options} onChange={onChange} />
      </div>
      {complete && (
        <p className="m-0 flex items-center gap-1.5 text-xs leading-4 text-de-success">
          <Check className="size-3.5" strokeWidth={2} aria-hidden="true" />
          {t("billing.card.valid")}
        </p>
      )}
    </div>
  );
}

/** Small reassurance list under a payment form. */
export function FinePrint({ items }: { items: string[] }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0 text-xs leading-4 text-de-ink-muted">
      {items.map((item) => (
        <li key={item} className="flex gap-2">
          <span aria-hidden="true">•</span>
          {item}
        </li>
      ))}
    </ul>
  );
}
