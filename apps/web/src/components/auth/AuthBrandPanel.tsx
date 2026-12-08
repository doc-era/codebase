import { CheckCircle2, FileText, History, PenLine, ShieldCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";

const FEATURES: { icon: LucideIcon; text: string }[] = [
  { icon: History, text: "Histórico completo de versões, com quem alterou e quando." },
  { icon: PenLine, text: "Assinatura eletrônica com verificação biométrica." },
  { icon: ShieldCheck, text: "Permissões por departamento: cada pessoa vê só o que precisa." },
];

// Illustrative signers for the sample document card (product illustration, not real data).
const SIGNERS = [
  { initials: "MS", name: "Marina Souza", signedAt: "28/11 16:42" },
  { initials: "JP", name: "João Pereira", signedAt: "28/11 17:05" },
  { initials: "AR", name: "Ana Ribeiro", signedAt: "29/11 09:18" },
];

/**
 * Navy brand panel for the auth screens (new UI, Doc Era design system).
 * Hidden below `lg`; the form takes the full width there.
 */
export function AuthBrandPanel() {
  return (
    <aside className="relative flex min-h-dvh flex-col justify-between gap-10 overflow-hidden bg-de-brand px-[clamp(32px,4.5vw,72px)] py-14 text-de-on-brand max-lg:hidden dark:border-l dark:border-de-border dark:bg-de-surface-sunken dark:text-de-ink">
      {/* Circuit rings motif, taken from the Doc Era mark. Bottom corner, behind the sample card, so it never runs under the headline */}
      <svg
        viewBox="0 0 480 360"
        aria-hidden="true"
        className="pointer-events-none absolute -right-15 -bottom-10 h-[360px] w-[480px] fill-none stroke-current stroke-[14] text-white/10 dark:text-de-border"
      >
        <circle cx="120" cy="96" r="36" />
        <circle cx="240" cy="96" r="36" />
        <circle cx="360" cy="96" r="36" />
        <path d="M156 96h48M276 96h48M96 128v104" />
        <circle cx="120" cy="264" r="36" />
        <circle cx="360" cy="264" r="36" />
        <path d="M156 264h168" />
      </svg>

      <div className="relative flex max-w-[520px] flex-col gap-6">
        <span className="inline-flex h-6 items-center self-start rounded-de-sm bg-white/10 px-2.5 text-[11px] leading-4 font-semibold tracking-[0.06em] uppercase dark:bg-de-brand-soft dark:text-de-brand-ink">
          Gestão documental
        </span>
        <h2 className="m-0 font-de-display text-[36px] leading-[44px] font-semibold tracking-[-0.015em] text-balance">
          Os documentos da sua empresa, organizados, versionados e assinados.
        </h2>
        <ul className="m-0 flex list-none flex-col gap-3.5 p-0 text-[15px] leading-[22px]">
          {FEATURES.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-start gap-3">
              <Icon className="size-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="text-white/80 dark:text-de-ink-muted">{text}</span>
            </li>
          ))}
        </ul>
      </div>

      <div
        aria-hidden="true"
        className="relative max-w-[440px] rounded-de-lg border border-de-border bg-de-surface text-sm text-de-ink shadow-de-lg"
      >
        <div className="flex items-center gap-3 border-b border-de-border px-5 py-4">
          <span className="grid size-8 shrink-0 place-items-center rounded-de-sm bg-de-surface-sunken text-de-ink-muted">
            <FileText className="size-4" strokeWidth={1.75} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium">Contrato de fornecimento 2027.pdf</div>
            <div className="font-de-mono text-xs text-de-ink-subtle tabular-nums">
              DOC-2026-00418 · v3 · 2,4 MB
            </div>
          </div>
          <span className="inline-flex h-[22px] items-center gap-1.5 rounded-de-sm bg-de-success-soft px-2 text-xs font-medium text-de-success">
            <span className="size-1.5 rounded-full bg-current" />
            Assinado
          </span>
        </div>
        <ul className="m-0 flex list-none flex-col gap-3 px-5 py-4">
          {SIGNERS.map((s) => (
            <li key={s.initials} className="flex items-center gap-2.5">
              <span className="grid size-7 place-items-center rounded-full bg-de-brand-soft text-[11px] font-semibold text-de-brand-ink">
                {s.initials}
              </span>
              <span className="flex-1">{s.name}</span>
              <span className="font-de-mono text-xs text-de-ink-subtle tabular-nums">
                {s.signedAt}
              </span>
              <CheckCircle2 className="size-4 text-de-success" strokeWidth={1.75} />
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
