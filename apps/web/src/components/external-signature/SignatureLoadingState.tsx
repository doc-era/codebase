import { Loader2 } from "lucide-react";

export function SignatureLoadingState({ message = "Carregando…" }: { message?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center text-de-ink-muted" role="status">
      <Loader2 className="size-7 animate-spin text-de-brand" aria-hidden="true" />
      <p className="m-0">{message}</p>
    </div>
  );
}
