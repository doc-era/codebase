import { Loader2, FileText, Shield } from "lucide-react";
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

export interface SignatureInfo {
  documentName: string;
  organizationName: string;
  requesterName: string;
  signerName: string;
  message?: string | null;
  status: string;
}

interface SignatureInfoStepProps {
  signatureInfo: SignatureInfo;
  email: string;
  setEmail: (email: string) => void;
  onRequestCode: () => void;
  isLoading: boolean;
}

export function SignatureInfoStep({
  signatureInfo,
  email,
  setEmail,
  onRequestCode,
  isLoading,
}: SignatureInfoStepProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
            <FileText className="h-6 w-6 text-primary" />
          </div>
          <div className="flex-1">
            <CardTitle className="text-xl">
              Novo Documento para Assinar
            </CardTitle>
            <CardDescription className="mt-1">
              Você foi convidado a assinar um documento
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="rounded-lg border bg-muted/50 p-4">
          <div className="space-y-3">
            <div className="flex justify-between items-start gap-4">
              <span className="text-sm text-muted-foreground">Documento:</span>
              <span className="text-sm font-semibold text-right">
                {signatureInfo.documentName}
              </span>
            </div>
            <div className="flex justify-between items-start gap-4">
              <span className="text-sm text-muted-foreground">
                Organização:
              </span>
              <span className="text-sm font-medium text-right">
                {signatureInfo.organizationName}
              </span>
            </div>
            <div className="flex justify-between items-start gap-4">
              <span className="text-sm text-muted-foreground">
                Solicitado por:
              </span>
              <span className="text-sm font-medium text-right">
                {signatureInfo.requesterName}
              </span>
            </div>
            <div className="flex justify-between items-start gap-4">
              <span className="text-sm text-muted-foreground">Signatário:</span>
              <span className="text-sm font-medium text-right">
                {signatureInfo.signerName}
              </span>
            </div>
          </div>
        </div>

        {signatureInfo.message && (
          <Alert>
            <AlertDescription>
              <strong>Mensagem:</strong> {signatureInfo.message}
            </AlertDescription>
          </Alert>
        )}

        <Alert className="bg-blue-50 border-blue-200">
          <Shield className="h-4 w-4 text-blue-600" />
          <AlertDescription className="text-blue-900">
            <strong>Processo Seguro:</strong> Para assinar, você receberá um
            código de acesso por email.
          </AlertDescription>
        </Alert>

        <div className="space-y-2">
          <Label htmlFor="email">Confirme seu email</Label>
          <Input
            id="email"
            type="email"
            placeholder="seu@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isLoading}
          />
        </div>

        <Button
          onClick={onRequestCode}
          className="w-full"
          disabled={!email || isLoading}
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Enviando código...
            </>
          ) : (
            "Solicitar Código de Acesso"
          )}
        </Button>
      </CardContent>
    </Card>
  );
}

