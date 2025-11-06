"use client";

import { Check, Copy, FileCheck } from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import type { SignedDocumentValidation } from "@/types/validation";

interface ValidationResultProps {
  result: SignedDocumentValidation;
}

export function ValidationResult({ result }: ValidationResultProps) {
  const handleCopyHash = () => {
    navigator.clipboard.writeText(result.visualDocumentHash);
    toast.success("Hash copiado para a área de transferência");
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-100 dark:bg-green-900">
            <FileCheck className="h-5 w-5 text-green-600 dark:text-green-400" />
          </div>
          <div className="flex-1">
            <CardTitle className="text-xl">
              Documento Validado com Sucesso
            </CardTitle>
            <CardDescription>
              Este documento foi assinado usando nossa plataforma e é autêntico
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Document Information */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold">Informações do Documento</h3>
          <div className="grid gap-3 rounded-lg border p-4">
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">
                Nome do Documento
              </span>
              <span className="text-sm font-medium">{result.documentName}</span>
            </div>
            <Separator />
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">
                Data de Assinatura
              </span>
              <span className="text-sm font-medium">
                {format(new Date(result.signedDate), "dd/MM/yyyy 'às' HH:mm")}
              </span>
            </div>
            {result.organizationName && (
              <>
                <Separator />
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">
                    Organização
                  </span>
                  <span className="text-sm font-medium">
                    {result.organizationName}
                  </span>
                </div>
              </>
            )}
            <Separator />
            <div className="flex flex-col gap-2">
              <span className="text-sm text-muted-foreground">
                Hash do Documento (SHA-256)
              </span>
              <div className="flex items-center gap-2">
                <code className="flex-1 rounded bg-muted px-2 py-1 text-xs font-mono break-all">
                  {result.visualDocumentHash}
                </code>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={handleCopyHash}
                  title="Copiar hash"
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Signatures Information */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Assinaturas</h3>
            <Badge variant="secondary">
              {result.signaturesCount}{" "}
              {result.signaturesCount === 1 ? "assinatura" : "assinaturas"}
            </Badge>
          </div>
          <div className="space-y-3">
            {result.signatures.map((signature, index) => (
              <div
                key={index}
                className="flex items-start gap-3 rounded-lg border p-4"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
                  <Check className="h-4 w-4 text-primary" />
                </div>
                <div className="flex-1 space-y-2">
                  <div>
                    <p className="text-sm font-medium">
                      {signature.signerName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Assinado em{" "}
                      {format(
                        new Date(signature.signingDate),
                        "dd/MM/yyyy 'às' HH:mm"
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs">
                      {signature.authenticationMethod}
                    </Badge>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
