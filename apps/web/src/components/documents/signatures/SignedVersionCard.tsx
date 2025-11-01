"use client";

import { SignedDocumentVersion } from "@/types/signature";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { Download, Eye, CheckCircle2, Hash } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { formatSignatureHash } from "@/lib/signatureUtils";

interface SignedVersionCardProps {
  signedVersion: SignedDocumentVersion;
  onPreview?: () => void;
  onDownload?: () => void;
}

export function SignedVersionCard({
  signedVersion,
  onPreview,
  onDownload,
}: SignedVersionCardProps) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-500" />
              <h4 className="font-medium">Versão Assinada</h4>
              <Badge variant="outline" className="text-xs">
                {signedVersion.signaturesCount}{" "}
                {signedVersion.signaturesCount === 1 ? "assinatura" : "assinaturas"}
              </Badge>
            </div>

            <div className="text-sm text-muted-foreground space-y-1">
              <p>
                Criado em{" "}
                {format(new Date(signedVersion.createdAt), "dd/MM/yyyy 'às' HH:mm", {
                  locale: ptBR,
                })}
              </p>

              <div className="flex items-center gap-2">
                <Hash className="h-3 w-3" />
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="font-mono text-xs cursor-help">
                        {formatSignatureHash(signedVersion.documentHash)}
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>
                      <div className="space-y-1">
                        <p className="font-semibold text-xs">Hash do Documento</p>
                        <p className="font-mono text-xs break-all max-w-[300px]">
                          {signedVersion.documentHash}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Algoritmo: {signedVersion.hashAlgorithm}
                        </p>
                      </div>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            {onPreview && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="outline" size="sm" onClick={onPreview}>
                      <Eye className="h-4 w-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Visualizar documento</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
            {onDownload && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="outline" size="sm" onClick={onDownload}>
                      <Download className="h-4 w-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Baixar documento assinado</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

