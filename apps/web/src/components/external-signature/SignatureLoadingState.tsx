import { Loader2 } from "lucide-react";

interface SignatureLoadingStateProps {
  message?: string;
}

export function SignatureLoadingState({
  message = "Carregando informações...",
}: SignatureLoadingStateProps) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto mb-4" />
        <p className="text-muted-foreground">{message}</p>
      </div>
    </div>
  );
}
