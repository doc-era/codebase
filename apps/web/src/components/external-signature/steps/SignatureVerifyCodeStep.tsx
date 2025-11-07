import { Loader2, Shield } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CodeInput } from "@/components/ui/CodeInput";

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
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
            <Shield className="h-6 w-6 text-primary" />
          </div>
          <div className="flex-1">
            <CardTitle className="text-xl">Digite o Código de Acesso</CardTitle>
            <CardDescription className="mt-1">
              Um código de 6 dígitos foi enviado para <strong>{email}</strong>
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label>Código de 6 dígitos</Label>
          <CodeInput
            length={6}
            value={code}
            onChange={setCode}
            disabled={isLoading}
          />
        </div>

        <Alert>
          <AlertDescription className="text-sm">
            O código expira em 1 hora. Não compartilhe este código com ninguém.
          </AlertDescription>
        </Alert>

        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={onBack}
            className="flex-1"
            disabled={isLoading}
          >
            Voltar
          </Button>
          <Button
            onClick={onVerifyCode}
            className="flex-1"
            disabled={code.length !== 6 || isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Verificando...
              </>
            ) : (
              "Verificar Código"
            )}
          </Button>
        </div>

        <Button
          variant="link"
          onClick={onResendCode}
          className="w-full"
          disabled={isLoading}
        >
          Reenviar código
        </Button>
      </CardContent>
    </Card>
  );
}

