import { useTranslations } from "next-intl";
import { CheckCircle2 } from "lucide-react";
import { PublicCard } from "@/components/public/PublicShell";

export function SignatureSuccessStep() {
  const t = useTranslations();
  return (
    <PublicCard
      tone="success"
      icon={<CheckCircle2 strokeWidth={1.75} />}
      title={t("signing.success.title")}
      description={t("signing.success.description")}
    >
      <p className="m-0 rounded-de-md bg-de-surface-sunken px-4 py-3 text-de-ink-muted">
        {t("signing.success.note")}
      </p>
    </PublicCard>
  );
}
