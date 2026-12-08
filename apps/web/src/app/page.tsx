import Link from "next/link";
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
import { fetchPublicProducts } from "@/lib/public-products";

/** What the product does today (each item maps to a shipped feature). */
const FEATURES: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: History,
    title: "Versões e histórico",
    text: "Cada envio vira uma nova versão. Você vê quem enviou, quando, e abre qualquer versão anterior.",
  },
  {
    icon: FolderTree,
    title: "Pastas e departamentos",
    text: "Organize em pastas e restrinja documentos a departamentos: cada pessoa vê só o que precisa ver.",
  },
  {
    icon: PenLine,
    title: "Assinatura eletrônica",
    text: "Peça assinaturas a pessoas de dentro e de fora da empresa, em ordem ou em paralelo, com código por e-mail e verificação de identidade.",
  },
  {
    icon: GitBranch,
    title: "Fluxos de aprovação",
    text: "Defina quem precisa aprovar cada tipo de documento, em etapas, e acompanhe onde cada um está parado.",
  },
  {
    icon: CalendarClock,
    title: "Prazos e lembretes",
    text: "Registre vencimentos e renovações nos documentos e receba lembretes antes de o prazo chegar.",
  },
  {
    icon: ScrollText,
    title: "Auditoria completa",
    text: "Tudo o que acontece fica registrado: quem abriu, baixou, alterou, assinou ou excluiu, de onde e quando.",
  },
];

function ProductPreview() {
  // Illustration of the documents screen (sample content, not real data).
  const rows = [
    { name: "Contrato de fornecimento 2027.pdf", meta: "v3 · Jurídico", badge: "Assinado", tone: "success" },
    { name: "Política de férias.docx", meta: "v1 · RH", badge: "Em aprovação", tone: "info" },
    { name: "Alvará de funcionamento.pdf", meta: "v2 · Administrativo", badge: "Vence em 12 dias", tone: "warning" },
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
        <span className="ml-3 text-xs font-medium text-de-ink-muted">Documentos › Contratos</span>
      </div>
      <ul className="m-0 list-none p-0">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center gap-3 border-t border-de-border px-4 py-3 first:border-t-0">
            <span className="grid size-8 shrink-0 place-items-center rounded-de-sm bg-de-surface-sunken text-de-ink-muted">
              <FileText className="size-4" strokeWidth={1.75} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium text-de-ink">{r.name}</span>
              <span className="block text-xs text-de-ink-subtle">{r.meta}</span>
            </span>
            <span className={`shrink-0 rounded-de-sm px-2 py-0.5 text-xs font-medium ${tones[r.tone]}`}>{r.badge}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function Home() {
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
            <nav aria-label="Seções" className="ml-4 hidden gap-6 text-[13px] font-medium text-de-ink-muted md:flex">
              <a href="#recursos" className="hover:text-de-ink">
                Recursos
              </a>
              <PricingNavLink className="hover:text-de-ink">Planos</PricingNavLink>
              <a href="#contato" className="hover:text-de-ink">
                Contato
              </a>
            </nav>
            <div className="ml-auto flex items-center gap-2">
              <Link href="/auth/login" className={buttonClass({ variant: "ghost", className: "max-md:hidden" })}>
                Entrar
              </Link>
              <TrialCTAButton
                ctaName="Começar teste grátis"
                ctaLocation="hero_section"
                className={buttonClass({ variant: "primary" })}
              >
                Testar grátis
              </TrialCTAButton>
              {/* Below md the section links and "Entrar" move into this menu */}
              <LandingMobileMenu>
                <nav
                  aria-label="Menu de seções"
                  className="absolute top-full right-0 mt-2 flex w-52 flex-col rounded-de-md border border-de-border bg-de-surface p-1.5 text-[14px] font-medium text-de-ink shadow-de-lg"
                >
                  <a href="#recursos" className="rounded-de-sm px-3 py-2 hover:bg-de-surface-hover">
                    Recursos
                  </a>
                  <PricingNavLink className="rounded-de-sm px-3 py-2 hover:bg-de-surface-hover">Planos</PricingNavLink>
                  <a href="#contato" className="rounded-de-sm px-3 py-2 hover:bg-de-surface-hover">
                    Contato
                  </a>
                  <Link href="/auth/login" className="mt-1 rounded-de-sm border-t border-de-border px-3 py-2 hover:bg-de-surface-hover">
                    Entrar
                  </Link>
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
                Gestão documental para empresas
              </span>
              <h1 className="m-0 font-de-display text-[40px] leading-[48px] font-semibold tracking-[-0.015em] text-balance sm:text-[48px] sm:leading-[56px]">
                Os documentos da sua empresa, organizados, versionados e assinados.
              </h1>
              <p className="m-0 max-w-[56ch] text-base leading-7 text-de-ink-muted">
                Um lugar só para guardar contratos, políticas e registros, controlar quem vê cada um, pedir aprovações e
                assinaturas, e não perder nenhum prazo.
              </p>
              <div className="flex flex-wrap gap-3">
                <TrialCTA label="Começar teste grátis" />
                <a href="#contato" className={buttonClass({ variant: "secondary", size: "lg" })}>
                  Falar com a gente
                </a>
              </div>
              <p className="m-0 text-[13px] text-de-ink-subtle">{TRIAL_DAYS} dias grátis. Sem cartão de crédito para começar.</p>
            </div>
            <ProductPreview />
          </section>

          {/* Features */}
          <section id="recursos" className="border-t border-de-border bg-de-surface">
            <div className="mx-auto max-w-[1180px] px-5 py-16 sm:px-8 lg:py-20">
              <div className="mb-10 flex max-w-[640px] flex-col gap-3">
                <h2 className="m-0 font-de-display text-[32px] leading-10 font-semibold tracking-[-0.01em]">
                  O que você faz com o Doc Era
                </h2>
                <p className="m-0 text-base leading-7 text-de-ink-muted">
                  Feito para a rotina de escritórios, RH, jurídico e administrativo: menos e-mail com anexo, menos
                  planilha de controle.
                </p>
              </div>
              <ul className="m-0 grid list-none gap-px overflow-hidden rounded-de-lg border border-de-border bg-de-border p-0 sm:grid-cols-2 lg:grid-cols-3">
                {FEATURES.map(({ icon: Icon, title, text }) => (
                  <li key={title} className="flex flex-col gap-3 bg-de-surface p-6">
                    <span className="grid size-10 place-items-center rounded-de-md bg-de-brand-soft text-de-brand-ink">
                      <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <h3 className="m-0 font-de-display text-lg leading-[26px] font-semibold">{title}</h3>
                    <p className="m-0 leading-6 text-de-ink-muted">{text}</p>
                  </li>
                ))}
              </ul>
              <div className="mt-6 grid gap-4 sm:grid-cols-3">
                {[
                  { icon: Building2, text: "Várias empresas na mesma conta, com dados separados." },
                  { icon: ShieldCheck, text: "Permissões por pessoa e por cargo, ajustáveis por organização." },
                  { icon: Bell, text: "Notificações de prazos, aprovações e assinaturas pendentes." },
                ].map(({ icon: Icon, text }) => (
                  <p key={text} className="m-0 flex items-start gap-2.5 text-de-ink-muted">
                    <Icon className="mt-0.5 size-4 shrink-0 text-de-ink-subtle" strokeWidth={1.75} aria-hidden="true" />
                    {text}
                  </p>
                ))}
              </div>
            </div>
          </section>

          {/* Pricing */}
          <section id="planos" className="border-t border-de-border">
            <div className="mx-auto max-w-[1180px] px-5 py-16 sm:px-8 lg:py-20">
              <div className="mb-10 flex max-w-[640px] flex-col gap-3">
                <h2 className="m-0 font-de-display text-[32px] leading-10 font-semibold tracking-[-0.01em]">Planos</h2>
                <p className="m-0 text-base leading-7 text-de-ink-muted">
                  Comece com {TRIAL_DAYS} dias grátis. Depois, você paga a gestão de documentos e só os módulos que usar.
                </p>
              </div>

              {products ? <LandingPricing products={products} /> : <LandingPricingFallback />}
            </div>
          </section>

          {/* Contact */}
          <section id="contato" className="border-t border-de-border bg-de-surface">
            <div className="mx-auto grid max-w-[1180px] gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_1.1fr] lg:py-20">
              <div className="flex flex-col gap-3">
                <h2 className="m-0 font-de-display text-[32px] leading-10 font-semibold tracking-[-0.01em]">Fale com a gente</h2>
                <p className="m-0 max-w-[48ch] text-base leading-7 text-de-ink-muted">
                  Quer ver o Doc Era com os documentos da sua empresa, tirar dúvidas sobre planos ou migrar o que já existe?
                  Mande uma mensagem.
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
                <h2 className="m-0 font-de-display text-[28px] leading-9 font-semibold">Comece hoje, sem cartão.</h2>
                <p className="m-0 text-white/80">{TRIAL_DAYS} dias para testar com a sua equipe.</p>
              </div>
              <TrialCTAButton
                ctaName="Começar teste grátis"
                ctaLocation="hero_section"
                className="inline-flex h-11 items-center gap-2 rounded-de-md bg-white px-[18px] text-[15px] font-medium text-de-brand hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Começar teste grátis
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </TrialCTAButton>
            </div>
          </section>
        </main>

        <footer className="border-t border-de-border bg-de-surface">
          <div className="mx-auto flex max-w-[1180px] flex-col gap-6 px-5 py-10 sm:px-8 md:flex-row md:items-center md:justify-between">
            <DocEraLogo />
            <nav aria-label="Rodapé" className="flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-de-ink-muted">
              {[
                { name: "Recursos", href: "#recursos" },
                { name: "Planos", href: "#planos" },
                { name: "Blog", href: "/blog/assinatura-digital" },
                { name: "Validar documento", href: "/validate" },
                { name: "Termos de uso", href: "/terms" },
                { name: "Privacidade", href: "/privacy" },
              ].map((l) => (
                <FooterLink key={l.name} name={l.name} href={l.href} className="hover:text-de-ink hover:underline" />
              ))}
            </nav>
            <span className="text-xs text-de-ink-subtle">© {new Date().getFullYear()} Doc Era</span>
          </div>
        </footer>
      </div>
    </>
  );
}
