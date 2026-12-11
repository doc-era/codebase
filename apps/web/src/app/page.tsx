import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { MessageKey } from "@doc-era/i18n";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  Bell,
  Building2,
  CalendarClock,
  FileText,
  FolderTree,
  GitBranch,
  History,
  PenLine,
  ScrollText,
  ShieldCheck,
} from "lucide-react";
import { buttonClass } from "@/components/de";
import { PublicLanguageSwitcher } from "@/components/i18n/PublicLanguageSwitcher";
import { DocEraLogo } from "@/components/auth/DocEraLogo";
import { ContactForm } from "@/components/landing/contact-form";
import { FooterLink, LandingMobileMenu, PricingNavLink, TrialCTAButton } from "@/components/landing/landing-client";
import { LandingPricing, TRIAL_DAYS, TrialCTA } from "@/components/landing/landing-pricing";
import { LandingPricingFallback } from "@/components/landing/landing-pricing-fallback";
import {
  StructuredData,
  breadcrumbSchema,
  organizationSchema,
  softwareApplicationSchema,
  websiteSchema,
} from "@/components/seo/structured-data";
import { CTA_NAME_START_TRIAL, FOOTER_TRACKING } from "@/components/landing/landing-tracking";
import type { Translate } from "@/i18n/translate";
import { fetchPublicProducts } from "@/lib/public-products";

/** What the product does today (each item maps to a shipped feature). */
const FEATURES: { icon: LucideIcon; title: MessageKey; text: MessageKey }[] = [
  { icon: History, title: "public.landing.features.history.title", text: "public.landing.features.history.text" },
  { icon: FolderTree, title: "public.landing.features.folders.title", text: "public.landing.features.folders.text" },
  { icon: PenLine, title: "public.landing.features.signature.title", text: "public.landing.features.signature.text" },
  { icon: GitBranch, title: "public.landing.features.workflows.title", text: "public.landing.features.workflows.text" },
  { icon: CalendarClock, title: "public.landing.features.deadlines.title", text: "public.landing.features.deadlines.text" },
  { icon: ScrollText, title: "public.landing.features.audit.title", text: "public.landing.features.audit.text" },
];

const EXTRAS: { icon: LucideIcon; text: MessageKey }[] = [
  { icon: Building2, text: "public.landing.extras.companies" },
  { icon: ShieldCheck, text: "public.landing.extras.permissions" },
  { icon: Bell, text: "public.landing.extras.notifications" },
];

const FOOTER_LINKS: { tracking: string; label: MessageKey; href: string }[] = [
  { tracking: FOOTER_TRACKING.features, label: "public.landing.footer.features", href: "#recursos" },
  { tracking: FOOTER_TRACKING.pricing, label: "public.landing.footer.pricing", href: "#planos" },
  { tracking: FOOTER_TRACKING.blog, label: "public.landing.footer.blog", href: "/blog/assinatura-digital" },
  { tracking: FOOTER_TRACKING.validate, label: "public.landing.footer.validate", href: "/validate" },
  { tracking: FOOTER_TRACKING.terms, label: "public.landing.footer.terms", href: "/terms" },
  { tracking: FOOTER_TRACKING.privacy, label: "public.landing.footer.privacy", href: "/privacy" },
];

const PREVIEW_ROWS: Record<"contract" | "policy" | "permit", { name: MessageKey; meta: MessageKey; badge: MessageKey }> = {
  contract: {
    name: "public.landing.preview.rows.contract.name",
    meta: "public.landing.preview.rows.contract.meta",
    badge: "public.landing.preview.rows.contract.badge",
  },
  policy: {
    name: "public.landing.preview.rows.policy.name",
    meta: "public.landing.preview.rows.policy.meta",
    badge: "public.landing.preview.rows.policy.badge",
  },
  permit: {
    name: "public.landing.preview.rows.permit.name",
    meta: "public.landing.preview.rows.permit.meta",
    badge: "public.landing.preview.rows.permit.badge",
  },
};

function ProductPreview({ t }: { t: Translate }) {
  // Illustration of the documents screen (sample content, not real data).
  const rows = [
    { key: "contract", tone: "success" },
    { key: "policy", tone: "info" },
    { key: "permit", tone: "warning" },
  ] as const;
  const tones = {
    success: "bg-de-success-soft text-de-success",
    info: "bg-de-brand-soft text-de-brand-ink",
    warning: "bg-de-warning-soft text-de-warning",
  };
  return (
    <div aria-hidden="true" className="overflow-hidden rounded-de-lg border border-de-border bg-de-surface shadow-de-lg">
      <div className="flex items-center gap-2 border-b border-de-border px-4 py-3">
        <span className="size-2.5 rounded-full bg-de-border-strong" />
        <span className="size-2.5 rounded-full bg-de-border-strong" />
        <span className="size-2.5 rounded-full bg-de-border-strong" />
        <span className="ml-3 text-xs font-medium text-de-ink-muted">{t("public.landing.preview.path")}</span>
      </div>
      <ul className="m-0 list-none p-0">
        {rows.map((r) => (
          <li key={r.key} className="flex items-center gap-3 border-t border-de-border px-4 py-3 first:border-t-0">
            <span className="grid size-8 shrink-0 place-items-center rounded-de-sm bg-de-surface-sunken text-de-ink-muted">
              <FileText className="size-4" strokeWidth={1.75} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium text-de-ink">{t(PREVIEW_ROWS[r.key].name)}</span>
              <span className="block text-xs text-de-ink-subtle">{t(PREVIEW_ROWS[r.key].meta)}</span>
            </span>
            <span className={`shrink-0 rounded-de-sm px-2 py-0.5 text-xs font-medium ${tones[r.tone]}`}>{t(PREVIEW_ROWS[r.key].badge)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function Home() {
  const t = await getTranslations();
  const products = await fetchPublicProducts();

  return (
    <>
      <StructuredData data={organizationSchema} />
      <StructuredData data={websiteSchema} />
      <StructuredData data={softwareApplicationSchema} />
      <StructuredData data={breadcrumbSchema} />

      <div className="min-h-dvh bg-de-canvas font-de-sans text-sm text-de-ink">
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-de-border bg-de-surface/95 backdrop-blur">
          <div className="mx-auto flex max-w-[1180px] items-center gap-6 px-5 py-3 sm:px-8">
            <DocEraLogo />
            <nav aria-label={t("public.landing.nav.sections")} className="ml-4 hidden gap-6 text-[13px] font-medium text-de-ink-muted md:flex">
              <a href="#recursos" className="hover:text-de-ink">
                {t("public.landing.nav.features")}
              </a>
              <PricingNavLink className="hover:text-de-ink">{t("public.landing.nav.pricing")}</PricingNavLink>
              <a href="#contato" className="hover:text-de-ink">
                {t("public.landing.nav.contact")}
              </a>
            </nav>
            <div className="ml-auto flex items-center gap-2">
              <Link href="/auth/login" className={buttonClass({ variant: "ghost", className: "max-md:hidden" })}>
                {t("public.landing.nav.login")}
              </Link>
              <PublicLanguageSwitcher className="max-md:hidden" />
              <TrialCTAButton
                ctaName={CTA_NAME_START_TRIAL}
                ctaLocation="hero_section"
                className={buttonClass({ variant: "primary" })}
              >
                {t("public.landing.nav.trial")}
              </TrialCTAButton>
              {/* Below md the section links and "Entrar" move into this menu */}
              <LandingMobileMenu>
                <nav
                  aria-label={t("public.landing.nav.mobileSections")}
                  className="absolute top-full right-0 mt-2 flex w-52 flex-col rounded-de-md border border-de-border bg-de-surface p-1.5 text-[14px] font-medium text-de-ink shadow-de-lg"
                >
                  <a href="#recursos" className="rounded-de-sm px-3 py-2 hover:bg-de-surface-hover">
                    {t("public.landing.nav.features")}
                  </a>
                  <PricingNavLink className="rounded-de-sm px-3 py-2 hover:bg-de-surface-hover">
                    {t("public.landing.nav.pricing")}
                  </PricingNavLink>
                  <a href="#contato" className="rounded-de-sm px-3 py-2 hover:bg-de-surface-hover">
                    {t("public.landing.nav.contact")}
                  </a>
                  <Link href="/auth/login" className="mt-1 rounded-de-sm border-t border-de-border px-3 py-2 hover:bg-de-surface-hover">
                    {t("public.landing.nav.login")}
                  </Link>
                  <PublicLanguageSwitcher className="mt-1 border-t border-de-border px-3 py-2" />
                </nav>
              </LandingMobileMenu>
            </div>
          </div>
        </header>

        <main>
          {/* Hero */}
          <section className="mx-auto grid max-w-[1180px] items-center gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:py-24">
            <div className="flex flex-col gap-6">
              <span className="inline-flex h-6 w-fit items-center rounded-de-sm bg-de-brand-soft px-2.5 text-[11px] font-semibold tracking-[0.06em] text-de-brand-ink uppercase">
                {t("public.landing.hero.badge")}
              </span>
              <h1 className="m-0 font-de-display text-[40px] leading-[48px] font-semibold tracking-[-0.015em] text-balance sm:text-[48px] sm:leading-[56px]">
                {t("public.landing.hero.title")}
              </h1>
              <p className="m-0 max-w-[56ch] text-base leading-7 text-de-ink-muted">
                {t("public.landing.hero.text")}
              </p>
              <div className="flex flex-wrap gap-3">
                <TrialCTA label={t("public.landing.hero.cta")} />
                <a href="#contato" className={buttonClass({ variant: "secondary", size: "lg" })}>
                  {t("public.landing.hero.contact")}
                </a>
              </div>
              <p className="m-0 text-[13px] text-de-ink-subtle">{t("public.landing.hero.trialNote", { days: TRIAL_DAYS })}</p>
            </div>
            <ProductPreview t={t} />
          </section>

          {/* Features */}
          <section id="recursos" className="border-t border-de-border bg-de-surface">
            <div className="mx-auto max-w-[1180px] px-5 py-16 sm:px-8 lg:py-20">
              <div className="mb-10 flex max-w-[640px] flex-col gap-3">
                <h2 className="m-0 font-de-display text-[32px] leading-10 font-semibold tracking-[-0.01em]">
                  {t("public.landing.features.title")}
                </h2>
                <p className="m-0 text-base leading-7 text-de-ink-muted">
                  {t("public.landing.features.text")}
                </p>
              </div>
              <ul className="m-0 grid list-none gap-px overflow-hidden rounded-de-lg border border-de-border bg-de-border p-0 sm:grid-cols-2 lg:grid-cols-3">
                {FEATURES.map(({ icon: Icon, title, text }) => (
                  <li key={title} className="flex flex-col gap-3 bg-de-surface p-6">
                    <span className="grid size-10 place-items-center rounded-de-md bg-de-brand-soft text-de-brand-ink">
                      <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <h3 className="m-0 font-de-display text-lg leading-[26px] font-semibold">{t(title)}</h3>
                    <p className="m-0 leading-6 text-de-ink-muted">{t(text)}</p>
                  </li>
                ))}
              </ul>
              <div className="mt-6 grid gap-4 sm:grid-cols-3">
                {EXTRAS.map(({ icon: Icon, text }) => (
                  <p key={text} className="m-0 flex items-start gap-2.5 text-de-ink-muted">
                    <Icon className="mt-0.5 size-4 shrink-0 text-de-ink-subtle" strokeWidth={1.75} aria-hidden="true" />
                    {t(text)}
                  </p>
                ))}
              </div>
            </div>
          </section>

          {/* Pricing */}
          <section id="planos" className="border-t border-de-border">
            <div className="mx-auto max-w-[1180px] px-5 py-16 sm:px-8 lg:py-20">
              <div className="mb-10 flex max-w-[640px] flex-col gap-3">
                <h2 className="m-0 font-de-display text-[32px] leading-10 font-semibold tracking-[-0.01em]">{t("public.landing.pricing.title")}</h2>
                <p className="m-0 text-base leading-7 text-de-ink-muted">
                  {t("public.landing.pricing.text", { days: TRIAL_DAYS })}
                </p>
              </div>

              {products ? <LandingPricing products={products} /> : <LandingPricingFallback />}
            </div>
          </section>

          {/* Contact */}
          <section id="contato" className="border-t border-de-border bg-de-surface">
            <div className="mx-auto grid max-w-[1180px] gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_1.1fr] lg:py-20">
              <div className="flex flex-col gap-3">
                <h2 className="m-0 font-de-display text-[32px] leading-10 font-semibold tracking-[-0.01em]">{t("public.landing.contact.title")}</h2>
                <p className="m-0 max-w-[48ch] text-base leading-7 text-de-ink-muted">
                  {t("public.landing.contact.text")}
                </p>
              </div>
              <div className="rounded-de-lg border border-de-border bg-de-surface p-6">
                <ContactForm />
              </div>
            </div>
          </section>

          {/* Final CTA */}
          <section className="bg-de-brand text-de-on-brand">
            <div className="mx-auto flex max-w-[1180px] flex-col items-start gap-5 px-5 py-14 sm:px-8 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-col gap-2">
                <h2 className="m-0 font-de-display text-[28px] leading-9 font-semibold">{t("public.landing.finalCta.title")}</h2>
                <p className="m-0 text-white/80">{t("public.landing.finalCta.text", { days: TRIAL_DAYS })}</p>
              </div>
              <TrialCTAButton
                ctaName={CTA_NAME_START_TRIAL}
                ctaLocation="hero_section"
                className="inline-flex h-11 items-center gap-2 rounded-de-md bg-white px-[18px] text-[15px] font-medium text-de-brand hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                {t("public.landing.finalCta.button")}
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </TrialCTAButton>
            </div>
          </section>
        </main>

        <footer className="border-t border-de-border bg-de-surface">
          <div className="mx-auto flex max-w-[1180px] flex-col gap-6 px-5 py-10 sm:px-8 md:flex-row md:items-center md:justify-between">
            <DocEraLogo />
            <nav aria-label={t("public.landing.footer.label")} className="flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-de-ink-muted">
              {FOOTER_LINKS.map((l) => (
                <FooterLink
                  key={l.tracking}
                  trackingName={l.tracking}
                  href={l.href}
                  className="hover:text-de-ink hover:underline"
                >
                  {t(l.label)}
                </FooterLink>
              ))}
            </nav>
            <span className="text-xs text-de-ink-subtle">{t("public.copyright", { year: new Date().getFullYear() })}</span>
          </div>
        </footer>
      </div>
    </>
  );
}
