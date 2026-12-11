import { useTranslations } from "next-intl";
import { SimplePdfViewer } from "./SimplePdfViewer";

export function DocumentViewer({ documentUrl }: { documentUrl: string }) {
  const t = useTranslations();
  return (
    <section
      aria-label={t("signing.document.label")}
      className="flex min-w-0 flex-col overflow-hidden rounded-de-lg border border-de-border bg-de-surface lg:sticky lg:top-20 lg:self-start"
    >
      <header className="border-b border-de-border px-5 py-3">
        <h2 className="m-0 font-de-display text-base leading-6 font-semibold">{t("signing.document.readTitle")}</h2>
        <p className="m-0 text-[13px] text-de-ink-muted">{t("signing.document.readHint")}</p>
      </header>
      <div className="bg-de-surface-sunken" style={{ height: "calc(100dvh - 14rem)", minHeight: 420 }}>
        <SimplePdfViewer url={documentUrl} />
      </div>
    </section>
  );
}
