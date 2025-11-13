"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CheckCircle2, XCircle, TrendingUp } from "lucide-react";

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

  const containerClass = inModal
    ? "flex flex-col p-4"
    : "flex min-h-screen items-center justify-center p-4";

  return (
    <div className={containerClass}>
      <Card className="w-full max-w-md mx-auto">
        <CardHeader className="text-center">
          <div className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full ${
            isMatch ? "bg-green-100" : "bg-red-100"
          }`}>
            {isMatch ? (
              <CheckCircle2 className="h-10 w-10 text-green-600" />
            ) : (
              <XCircle className="h-10 w-10 text-red-600" />
            )}
          </div>
          <CardTitle className={isMatch ? "text-green-900" : "text-red-900"}>
            {isMatch ? "Verificação Bem-Sucedida!" : "Verificação Falhou"}
          </CardTitle>
          <CardDescription className="text-base">
            {isMatch
              ? "Suas fotos foram comparadas com sucesso e sua identidade foi confirmada."
              : "Não foi possível verificar sua identidade. Por favor, tente novamente."}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Scores */}
          {isMatch && similarityScore !== null && (
            <div className="rounded-lg border p-4 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium text-sm">Similaridade</span>
                </div>
                <span className="font-semibold text-lg text-green-600">
                  {similarityScore.toFixed(1)}%
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-green-500 transition-all"
                  style={{ width: `${similarityScore}%` }}
                ></div>
              </div>
            </div>
          )}

          {/* Info Alert */}
          <Alert variant={isMatch ? "default" : "destructive"}>
            <AlertDescription>
              {isMatch ? (
                <>
                  <strong>✓ Identidade confirmada!</strong> Sua verificação
                  biométrica foi concluída com sucesso. Este processo foi
                  registrado com segurança.
                </>
              ) : (
                <>
                  <strong>⚠ Verificação não realizada.</strong> As fotos não
                  puderam ser comparadas com sucesso. Por favor, tente novamente
                  com fotos mais nítidas e bem iluminadas, ou entre em contato com
                  o suporte.
                </>
              )}
            </AlertDescription>
          </Alert>

          <Button
            onClick={() => window.close()}
            variant={isMatch ? "default" : "secondary"}
            size="lg"
            className="w-full"
          >
            Fechar
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
