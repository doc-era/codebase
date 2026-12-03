"use client";

import { CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { StepFrame } from "./StepFrame";

interface VerificationResultProps {
  result: {
    success: boolean;
    isMatch: boolean | null;
    similarityScore: number | null;
    verificationId: string;
  };
  inModal?: boolean;
}

export function VerificationResult({ result, inModal = false }: VerificationResultProps) {
  const { isMatch, similarityScore } = result;
  const Icon = isMatch ? CheckCircle2 : XCircle;

  return (
    <StepFrame inModal={inModal} title={isMatch ? "Identidade confirmada" : "Não foi possível confirmar sua identidade"}>
      <div className="flex flex-col items-center gap-4 text-center">
        <span
          className={cn(
            "grid size-14 place-items-center rounded-full",
            isMatch ? "bg-de-success-soft text-de-success" : "bg-de-danger-soft text-de-danger"
          )}
        >
          <Icon className="size-7" strokeWidth={1.75} aria-hidden="true" />
        </span>

        {isMatch ? (
          <p className="m-0 max-w-[40ch] text-de-ink-muted">
            Pronto. Você já pode fechar esta página e voltar para a tela onde estava assinando: ela segue
            sozinha.
          </p>
        ) : (
          <p className="m-0 max-w-[44ch] text-de-ink-muted">
            A selfie não correspondeu à foto do documento. Este link já foi usado; para tentar de novo, volte à
            tela onde estava assinando e gere uma nova verificação. Use um lugar bem iluminado e um documento
            sem reflexos.
          </p>
        )}

        {isMatch && similarityScore !== null && (
          <p className="m-0 text-xs text-de-ink-subtle tabular-nums">
            Semelhança entre as fotos: {similarityScore.toFixed(1)}%
          </p>
        )}
      </div>
    </StepFrame>
  );
}
