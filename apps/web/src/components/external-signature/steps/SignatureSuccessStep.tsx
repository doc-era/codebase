import { CheckCircle2 } from "lucide-react";
import { PublicCard } from "@/components/public/PublicShell";

export function SignatureSuccessStep() {
  return (
    <PublicCard
      tone="success"
      icon={<CheckCircle2 strokeWidth={1.75} />}
      title="Documento assinado"
      description="Sua assinatura foi registrada. Você já pode fechar esta página."
    >
      <p className="m-0 rounded-de-md bg-de-surface-sunken px-4 py-3 text-de-ink-muted">
        Quando todas as pessoas tiverem assinado, você recebe por e-mail um link para baixar o documento assinado.
      </p>
    </PublicCard>
  );
}
