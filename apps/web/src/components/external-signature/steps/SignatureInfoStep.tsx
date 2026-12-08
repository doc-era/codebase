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
  return (
    <PublicCard
      icon={<FileSignature strokeWidth={1.75} />}
      title="Você foi convidado a assinar um documento"
      description={`${signatureInfo.requesterName}, de ${signatureInfo.organizationName}, pediu a sua assinatura.`}
    >
      <FactList
        items={[
          { label: "Documento", value: signatureInfo.documentName },
          { label: "Assinante", value: signatureInfo.signerName },
          ...(signatureInfo.expiresAt
            ? [{ label: "Prazo", value: new Date(signatureInfo.expiresAt).toLocaleDateString("pt-BR") }]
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
          Confirme o seu e-mail
        </label>
        <p className="m-0 text-[13px] text-de-ink-muted">
          Use o e-mail em que você recebeu este convite. Vamos enviar um código de 6 dígitos para ele.
        </p>
        <input
          id="signer-email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="nome@empresa.com.br"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={isLoading}
          className={publicInputClass}
        />
        <Button type="submit" variant="primary" size="lg" className="mt-2 w-full" disabled={!email || isLoading}>
          <Mail strokeWidth={1.75} aria-hidden="true" />
          {isLoading ? "Enviando código…" : "Enviar código"}
        </Button>
      </form>
    </PublicCard>
  );
}
