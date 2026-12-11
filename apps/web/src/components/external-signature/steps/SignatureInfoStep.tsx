import { format } from "date-fns";
import { useTranslations } from "next-intl";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { FileSignature, Mail } from "lucide-react";
import { Button } from "@/components/de";
import { FactList, PublicCard, publicInputClass } from "@/components/public/PublicShell";

export interface SignatureInfo {
  documentName: string;
  organizationName: string;
  requesterName: string;
  signerName: string;
  message?: string | null;
  status: string;
  expiresAt?: string | null;
}

interface SignatureInfoStepProps {
  signatureInfo: SignatureInfo;
  email: string;
  setEmail: (email: string) => void;
  onRequestCode: () => void;
  isLoading: boolean;
}

export function SignatureInfoStep({ signatureInfo, email, setEmail, onRequestCode, isLoading }: SignatureInfoStepProps) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  return (
    <PublicCard
      icon={<FileSignature strokeWidth={1.75} />}
      title={t("signing.info.title")}
      description={t("signing.info.description", {
        requesterName: signatureInfo.requesterName,
        organizationName: signatureInfo.organizationName,
      })}
    >
      <FactList
        items={[
          { label: t("signing.info.document"), value: signatureInfo.documentName },
          { label: t("signing.info.signer"), value: signatureInfo.signerName },
          ...(signatureInfo.expiresAt
            ? [{ label: t("signing.info.deadline"), value: format(new Date(signatureInfo.expiresAt), "P", { locale: dateLocale }) }]
            : []),
        ]}
      />

      {signatureInfo.message && (
        <blockquote className="m-0 border-l-2 border-de-border-strong pl-3 text-de-ink-muted">
          “{signatureInfo.message}”
        </blockquote>
      )}

      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          onRequestCode();
        }}
      >
        <label htmlFor="signer-email" className="font-medium">
          {t("signing.info.emailLabel")}
        </label>
        <p className="m-0 text-[13px] text-de-ink-muted">
          {t("signing.info.emailHint")}
        </p>
        <input
          id="signer-email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder={t("signing.info.emailPlaceholder")}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={isLoading}
          className={publicInputClass}
        />
        <Button type="submit" variant="primary" size="lg" className="mt-2 w-full" disabled={!email || isLoading}>
          <Mail strokeWidth={1.75} aria-hidden="true" />
          {isLoading ? t("signing.info.sending") : t("signing.info.sendCode")}
        </Button>
      </form>
    </PublicCard>
  );
}
