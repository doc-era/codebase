import { Loader2, Shield } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { formatCPF, validateCPF } from "@/lib/validation/cpfValidation";

interface SignatureConfirmFormProps {
  cpf: string;
  setCpf: (cpf: string) => void;
  onExecuteSignature: () => void;
  isLoading: boolean;
}

export function SignatureConfirmForm({
  cpf,
  setCpf,
  onExecuteSignature,
  isLoading,
}: SignatureConfirmFormProps) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Shield className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1">
              <CardTitle className="text-lg">Confirmar Assinatura</CardTitle>
              <CardDescription>Digite seu CPF para confirmar</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="cpf">CPF</Label>
            <Input
              id="cpf"
              type="text"
              placeholder="000.000.000-00"
              value={cpf}
              onChange={(e) => setCpf(formatCPF(e.target.value))}
              maxLength={14}
              disabled={isLoading}
            />
            {cpf &&
              !validateCPF(cpf) &&
              cpf.replace(/\D/g, "").length === 11 && (
                <p className="text-sm text-destructive">CPF inválido</p>
              )}
          </div>

          <Alert className="bg-yellow-50 border-yellow-200">
            <AlertDescription className="text-yellow-900 text-sm">
              Ao assinar, você confirma que leu e concorda com o conteúdo do
              documento.
            </AlertDescription>
          </Alert>

          <Button
            onClick={onExecuteSignature}
            className="w-full"
            size="lg"
            disabled={!validateCPF(cpf) || isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Assinando...
              </>
            ) : (
              "Assinar Documento"
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Info adicional */}
      <Alert>
        <Shield className="h-4 w-4" />
        <AlertDescription className="text-sm">
          <strong>Segurança:</strong> Sua assinatura será registrada de forma
          segura e criptografada.
        </AlertDescription>
      </Alert>
    </div>
  );
}

