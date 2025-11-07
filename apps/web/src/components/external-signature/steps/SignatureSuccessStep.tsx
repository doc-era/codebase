import { CheckCircle } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";

export function SignatureSuccessStep() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-green-100">
            <CheckCircle className="h-6 w-6 text-green-600" />
          </div>
          <div className="flex-1">
            <CardTitle className="text-xl text-green-600">
              Documento Assinado com Sucesso!
            </CardTitle>
            <CardDescription className="mt-1">
              Sua assinatura foi registrada
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert className="bg-green-50 border-green-200">
          <AlertDescription className="text-green-900">
            Seu documento foi assinado com sucesso. Você receberá um email de
            confirmação em breve.
          </AlertDescription>
        </Alert>

        <div className="space-y-2 text-sm text-muted-foreground">
          <p>✅ Assinatura registrada</p>
          <p>✅ Email de confirmação será enviado</p>
          <p>
            ✅ Link para download do documento assinado será disponibilizado
            quando todos os signatários assinarem
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

