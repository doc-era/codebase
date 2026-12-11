import { useTranslations } from "next-intl";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/de";
import { CodeInput } from "@/components/ui/CodeInput";
import { PublicCard } from "@/components/public/PublicShell";

interface SignatureVerifyCodeStepProps {
  email: string;
  code: string;
  setCode: (code: string) => void;
  onVerifyCode: () => void;
  onBack: () => void;
  onResendCode: () => void;
  isLoading: boolean;
}

export function SignatureVerifyCodeStep({
  email,
  code,
  setCode,
  onVerifyCode,
  onBack,
  onResendCode,
  isLoading,
}: SignatureVerifyCodeStepProps) {
  const t = useTranslations();
  return (
    <PublicCard
      icon={<KeyRound strokeWidth={1.75} />}
      title={t("signing.verifyCode.title")}
      description={t.rich("signing.verifyCode.description", {
        email,
        strong: (chunks) => <strong className="text-de-ink">{chunks}</strong>,
      })}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          onVerifyCode();
        }}
      >
        <CodeInput length={6} value={code} onChange={setCode} disabled={isLoading} />
        <Button type="submit" variant="primary" size="lg" className="w-full" disabled={code.length !== 6 || isLoading}>
          {isLoading ? t("signing.verifyCode.checking") : t("signing.verifyCode.continue")}
        </Button>
      </form>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
        <Button variant="ghost" size="sm" onClick={onBack} disabled={isLoading}>
          {t("signing.verifyCode.changeEmail")}
        </Button>
        <Button variant="ghost" size="sm" onClick={onResendCode} disabled={isLoading}>
          {t("signing.verifyCode.resend")}
        </Button>
      </div>
      <p className="m-0 text-xs text-de-ink-subtle">
        {t("signing.verifyCode.spamHint")}
      </p>
    </PublicCard>
  );
}
