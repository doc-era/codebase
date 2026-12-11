import { useTranslations } from "next-intl";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/de";
import { publicInputClass } from "@/components/public/PublicShell";
import { formatCPF, validateCPF } from "@/lib/validation/cpfValidation";

interface SignatureConfirmFormProps {
  cpf: string;
  setCpf: (cpf: string) => void;
  onExecuteSignature: () => void;
  isLoading: boolean;
}

export function SignatureConfirmForm({ cpf, setCpf, onExecuteSignature, isLoading }: SignatureConfirmFormProps) {
  const t = useTranslations();
  const complete = cpf.replace(/\D/g, "").length === 11;
  const valid = validateCPF(cpf);
  return (
    <form
      className="flex flex-col gap-4 rounded-de-lg border border-de-border bg-de-surface p-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onExecuteSignature();
      }}
    >
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-de-md bg-de-brand-soft text-de-brand-ink" aria-hidden="true">
          <ShieldCheck className="size-[18px]" strokeWidth={1.75} />
        </span>
        <div>
          <h2 className="m-0 font-de-display text-base leading-6 font-semibold">{t("signing.confirm.title")}</h2>
          <p className="m-0 text-[13px] text-de-ink-muted">{t("signing.confirm.description")}</p>
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="signer-cpf" className="font-medium">
          {t("signing.confirm.cpfLabel")}
        </label>
        <input
          id="signer-cpf"
          inputMode="numeric"
          autoComplete="off"
          placeholder="000.000.000-00"
          value={cpf}
          onChange={(e) => setCpf(formatCPF(e.target.value))}
          maxLength={14}
          disabled={isLoading}
          aria-invalid={complete && !valid}
          aria-describedby="cpf-error"
          className={publicInputClass}
        />
        <p id="cpf-error" className="m-0 min-h-4 text-xs text-de-danger" aria-live="polite">
          {complete && !valid ? t("signing.confirm.cpfInvalid") : ""}
        </p>
      </div>
      <p className="m-0 rounded-de-md bg-de-surface-sunken px-3 py-2.5 text-[13px] text-de-ink-muted">
        {t("signing.confirm.consent")}
      </p>
      <Button type="submit" variant="primary" size="lg" className="w-full" disabled={!valid || isLoading}>
        {isLoading ? t("signing.confirm.signing") : t("signing.confirm.submit")}
      </Button>
    </form>
  );
}
