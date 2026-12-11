import { useLocale, useTranslations } from "next-intl";
import { defaultLocale, type MessageKey } from "@doc-era/i18n";
import { ArrowRight, Check } from "lucide-react";
import { buttonClass } from "@/components/de";
import type { PublicProduct } from "@/hooks/api/public/use-public-products.query";
import type { Translate } from "@/i18n/translate";
import { TrialCTAButton } from "./landing-client";
import { CTA_NAME_START_TRIAL } from "./landing-tracking";

export const BASE_PRODUCT_SLUG = "gestao-de-documentos";
export const TRIAL_DAYS = 30; // apps/api …/subscriptions/useCases/create-subscription.useCase.ts

/** Prices stay in BRL; only the number format follows the interface language. */
const formatBRL = (value: number, locale: string) =>
  new Intl.NumberFormat(locale, { style: "currency", currency: "BRL" }).format(value);

function priceLabel(p: PublicProduct, t: Translate, locale: string) {
  return p.price > 0 ? t("public.pricing.perMonth", { price: formatBRL(p.price, locale) }) : t("public.pricing.onRequest");
}

/** Storage tiers as "Até 10 GB incluídos · Acima: R$ 2,00/GB". */
function storageLines(p: PublicProduct | undefined, t: Translate, locale: string) {
  const tiers = p?.storageMeteredPrice?.tiers ?? [];
  return tiers.map((tier, i) => {
    const from = i === 0 ? 0 : (tiers[i - 1].up_to ?? 0);
    const range =
      tier.up_to === null
        ? t("public.pricing.storage.above", { from })
        : i === 0
          ? t("public.pricing.storage.upTo", { max: tier.up_to })
          : t("public.pricing.storage.between", { from, to: tier.up_to });
    return {
      range,
      price:
        tier.value === 0
          ? t("public.pricing.storage.included")
          : t("public.pricing.storage.perGb", { price: formatBRL(tier.value / 100, locale) }),
    };
  });
}

const BASE_BULLETS: MessageKey[] = [
  "public.pricing.bullets.documents",
  "public.pricing.bullets.departments",
  "public.pricing.bullets.deadlines",
  "public.pricing.bullets.audit",
  "public.pricing.bullets.people",
];

/** Product slug -> translated name/description (the DB only has the pt-BR text). Unknown slugs show the DB text. */
const PRODUCT_TEXT: Record<string, { name: MessageKey; description: MessageKey }> = {
  "gestao-de-documentos": { name: "public.products.gestaoDeDocumentos.name", description: "public.products.gestaoDeDocumentos.description" },
  "document-signer": { name: "public.products.documentSigner.name", description: "public.products.documentSigner.description" },
  "document-workflows": { name: "public.products.documentWorkflows.name", description: "public.products.documentWorkflows.description" },
  "customer-management": { name: "public.products.customerManagement.name", description: "public.products.customerManagement.description" },
};

/** Landing "Começar teste grátis" call to action (all instances share the same tracking label). */
export function TrialCTA({ label, variant = "primary" }: { label: string; variant?: "primary" | "secondary" }) {
  return (
    <TrialCTAButton ctaName={CTA_NAME_START_TRIAL} ctaLocation="hero_section" className={buttonClass({ variant, size: "lg" })}>
      {label}
      {variant === "primary" && <ArrowRight strokeWidth={1.75} aria-hidden="true" />}
    </TrialCTAButton>
  );
}

/** Base plan + optional modules cards. Renders on the server, or on the client as a fallback. */
export function LandingPricing({ products }: { products: PublicProduct[] | undefined }) {
  const t = useTranslations();
  const locale = useLocale();
  // pt-BR and unknown slugs show the DB text (admins can edit it); other languages use the catalog.
  const translated = (p: PublicProduct) => (locale === defaultLocale ? undefined : PRODUCT_TEXT[p.slug]);
  const productName = (p: PublicProduct) => {
    const text = translated(p);
    return text ? t(text.name) : p.name;
  };
  const productDescription = (p: PublicProduct) => {
    const text = translated(p);
    return text ? t(text.description) : p.description;
  };
  const available = (products ?? []).filter((p) => p.isAvailable);
  const base = available.find((p) => p.slug === BASE_PRODUCT_SLUG);
  const modules = available.filter((p) => p.slug !== BASE_PRODUCT_SLUG);
  const storage = storageLines(base, t, locale);

  return (
    <div className="grid gap-5 lg:grid-cols-[1.1fr_1fr]">
      <article className="flex flex-col gap-5 rounded-de-lg border-2 border-de-brand bg-de-surface p-6">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-semibold tracking-[0.06em] text-de-brand-ink uppercase">{t("public.pricing.baseBadge")}</span>
          <h3 className="m-0 font-de-display text-xl leading-7 font-semibold">
            {base ? productName(base) : t("public.pricing.baseFallbackName")}
          </h3>
          {base && <p className="m-0 font-de-display text-[28px] leading-9 font-semibold">{priceLabel(base, t, locale)}</p>}
        </div>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {BASE_BULLETS.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-de-success" aria-hidden="true" />
              {t(item)}
            </li>
          ))}
        </ul>
        {storage.length > 0 && (
          <div className="flex flex-col gap-1.5 rounded-de-md bg-de-surface-sunken px-4 py-3">
            <span className="text-[13px] font-medium">{t("public.pricing.storage.title")}</span>
            {storage.map((s) => (
              <span key={s.range} className="flex justify-between gap-4 text-[13px] text-de-ink-muted">
                <span>{s.range}</span>
                <span className="font-medium text-de-ink">{s.price}</span>
              </span>
            ))}
          </div>
        )}
        <div className="mt-auto">
          <TrialCTA label={t("public.pricing.cta")} />
        </div>
      </article>

      <div className="flex flex-col gap-3">
        <span className="text-[11px] font-semibold tracking-[0.06em] text-de-ink-muted uppercase">{t("public.pricing.modules")}</span>
        {modules.length === 0 ? (
          <p className="m-0 text-de-ink-muted">{t("public.pricing.loadingModules")}</p>
        ) : (
          modules.map((m) => (
            <article key={m.id} className="flex flex-col gap-1.5 rounded-de-lg border border-de-border bg-de-surface p-5">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="m-0 font-de-display text-base leading-6 font-semibold">{productName(m)}</h3>
                <span className="shrink-0 text-[13px] font-medium text-de-ink-muted">{priceLabel(m, t, locale)}</span>
              </div>
              <p className="m-0 text-[13px] leading-5 text-de-ink-muted">{productDescription(m)}</p>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
