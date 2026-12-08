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
  return (
    <PublicCard
      icon={<KeyRound strokeWidth={1.75} />}
      title="Digite o código"
      description={
        <>
          Enviamos um código de 6 dígitos para <strong className="text-de-ink">{email}</strong>. Ele vale por 15 minutos.
        </>
      }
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
          {isLoading ? "Conferindo…" : "Continuar"}
        </Button>
      </form>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
        <Button variant="ghost" size="sm" onClick={onBack} disabled={isLoading}>
          Trocar e-mail
        </Button>
        <Button variant="ghost" size="sm" onClick={onResendCode} disabled={isLoading}>
          Não recebi o código
        </Button>
      </div>
      <p className="m-0 text-xs text-de-ink-subtle">
        Confira a caixa de spam. Não compartilhe este código com ninguém.
      </p>
    </PublicCard>
  );
}
