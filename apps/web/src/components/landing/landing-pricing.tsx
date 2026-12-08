import { ArrowRight, Check } from "lucide-react";
import { buttonClass } from "@/components/de";
import type { PublicProduct } from "@/hooks/api/public/use-public-products.query";
import { TrialCTAButton } from "./landing-client";

export const BASE_PRODUCT_SLUG = "gestao-de-documentos";
export const TRIAL_DAYS = 30; // apps/api …/subscriptions/useCases/create-subscription.useCase.ts

const formatBRL = (value: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);

function priceLabel(p: PublicProduct) {
  return p.price > 0 ? `${formatBRL(p.price)}/mês` : "Sob consulta";
}

/** Storage tiers as "Até 10 GB incluídos · Acima: R$ 2,00/GB". */
function storageLines(p: PublicProduct | undefined) {
  const tiers = p?.storageMeteredPrice?.tiers ?? [];
  return tiers.map((t, i) => {
    const from = i === 0 ? 0 : (tiers[i - 1].up_to ?? 0);
    const range = t.up_to === null ? `Acima de ${from} GB` : i === 0 ? `Até ${t.up_to} GB` : `De ${from} a ${t.up_to} GB`;
    return { range, price: t.value === 0 ? "Incluído" : `${formatBRL(t.value / 100)} por GB` };
  });
}

/** Landing "Começar teste grátis" call to action (all instances share the same tracking label). */
export function TrialCTA({ label, variant = "primary" }: { label: string; variant?: "primary" | "secondary" }) {
  return (
    <TrialCTAButton ctaName="Começar teste grátis" ctaLocation="hero_section" className={buttonClass({ variant, size: "lg" })}>
      {label}
      {variant === "primary" && <ArrowRight strokeWidth={1.75} aria-hidden="true" />}
    </TrialCTAButton>
  );
}

/** Base plan + optional modules cards. Renders on the server, or on the client as a fallback. */
export function LandingPricing({ products }: { products: PublicProduct[] | undefined }) {
  const available = (products ?? []).filter((p) => p.isAvailable);
  const base = available.find((p) => p.slug === BASE_PRODUCT_SLUG);
  const modules = available.filter((p) => p.slug !== BASE_PRODUCT_SLUG);
  const storage = storageLines(base);

  return (
    <div className="grid gap-5 lg:grid-cols-[1.1fr_1fr]">
      <article className="flex flex-col gap-5 rounded-de-lg border-2 border-de-brand bg-de-surface p-6">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-semibold tracking-[0.06em] text-de-brand-ink uppercase">Plano base</span>
          <h3 className="m-0 font-de-display text-xl leading-7 font-semibold">{base?.name ?? "Gestão de Documentos"}</h3>
          {base && <p className="m-0 font-de-display text-[28px] leading-9 font-semibold">{priceLabel(base)}</p>}
        </div>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {[
            "Documentos, pastas, versões e lixeira",
            "Departamentos e permissões",
            "Prazos, lembretes e notificações",
            "Auditoria de tudo o que acontece",
            "Pessoas ilimitadas na organização",
          ].map((item) => (
            <li key={item} className="flex items-start gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-de-success" aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
        {storage.length > 0 && (
          <div className="flex flex-col gap-1.5 rounded-de-md bg-de-surface-sunken px-4 py-3">
            <span className="text-[13px] font-medium">Armazenamento</span>
            {storage.map((s) => (
              <span key={s.range} className="flex justify-between gap-4 text-[13px] text-de-ink-muted">
                <span>{s.range}</span>
                <span className="font-medium text-de-ink">{s.price}</span>
              </span>
            ))}
          </div>
        )}
        <div className="mt-auto">
          <TrialCTA label="Começar teste grátis" />
        </div>
      </article>

      <div className="flex flex-col gap-3">
        <span className="text-[11px] font-semibold tracking-[0.06em] text-de-ink-muted uppercase">Módulos opcionais</span>
        {modules.length === 0 ? (
          <p className="m-0 text-de-ink-muted">Carregando os módulos…</p>
        ) : (
          modules.map((m) => (
            <article key={m.id} className="flex flex-col gap-1.5 rounded-de-lg border border-de-border bg-de-surface p-5">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="m-0 font-de-display text-base leading-6 font-semibold">{m.name}</h3>
                <span className="shrink-0 text-[13px] font-medium text-de-ink-muted">{priceLabel(m)}</span>
              </div>
              <p className="m-0 text-[13px] leading-5 text-de-ink-muted">{m.description}</p>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
