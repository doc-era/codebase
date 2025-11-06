"use client";

import { format, isPast } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ShieldCheck, AlertTriangle, FileSignature } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { useVersionSignaturesQuery } from "@/hooks/api/documents/use-version-signatures.query";
import { ExistingSignature } from "@/types/document";

interface ViewSignaturesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  documentId: string;
  versionId: string;
  versionNumber: number;
}

function SignatureCard({ signature }: { signature: ExistingSignature }) {
  const isCertExpired = signature.certificateValidTo
    ? isPast(new Date(signature.certificateValidTo))
    : false;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <FileSignature className="h-4 w-4" />
            {signature.signerName || "Assinante não identificado"}
          </CardTitle>
          {isCertExpired && (
            <Badge variant="destructive" className="text-xs">
              Certificado expirado
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Organization */}
        {signature.signerOrganization && (
          <div>
            <p className="text-xs text-muted-foreground">Organização</p>
            <p className="text-sm font-medium">{signature.signerOrganization}</p>
          </div>
        )}

        {/* Signing Time */}
        {signature.signingTime && (
          <div>
            <p className="text-xs text-muted-foreground">Data da assinatura</p>
            <p className="text-sm">
              {format(new Date(signature.signingTime), "PPpp", { locale: ptBR })}
            </p>
          </div>
        )}

        {/* Certificate Info */}
        {(signature.certificateIssuer ||
          signature.certificateSerialNumber) && (
          <>
            <Separator />
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Informações do Certificado
              </p>

              {signature.certificateIssuer && (
                <div>
                  <p className="text-xs text-muted-foreground">Emissor</p>
                  <p className="text-sm break-all">
                    {signature.certificateIssuer}
                  </p>
                </div>
              )}

              {signature.certificateSerialNumber && (
                <div>
                  <p className="text-xs text-muted-foreground">
                    Número de série
                  </p>
                  <p className="text-sm font-mono text-xs break-all">
                    {signature.certificateSerialNumber}
                  </p>
                </div>
              )}

              {signature.certificateValidFrom && signature.certificateValidTo && (
                <div>
                  <p className="text-xs text-muted-foreground">
                    Validade do certificado
                  </p>
                  <p className="text-sm">
                    {format(new Date(signature.certificateValidFrom), "P", {
                      locale: ptBR,
                    })}{" "}
                    até{" "}
                    {format(new Date(signature.certificateValidTo), "P", {
                      locale: ptBR,
                    })}
                  </p>
                </div>
              )}
            </div>
          </>
        )}

        {/* Signature Metadata */}
        {(signature.signatureReason ||
          signature.signatureLocation ||
          signature.signatureContactInfo) && (
          <>
            <Separator />
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Metadados da Assinatura
              </p>

              {signature.signatureReason && (
                <div>
                  <p className="text-xs text-muted-foreground">Motivo</p>
                  <p className="text-sm">{signature.signatureReason}</p>
                </div>
              )}

              {signature.signatureLocation && (
                <div>
                  <p className="text-xs text-muted-foreground">Localização</p>
                  <p className="text-sm">{signature.signatureLocation}</p>
                </div>
              )}

              {signature.signatureContactInfo && (
                <div>
                  <p className="text-xs text-muted-foreground">Contato</p>
                  <p className="text-sm">{signature.signatureContactInfo}</p>
                </div>
              )}

              {signature.signatureFieldName && (
                <div>
                  <p className="text-xs text-muted-foreground">
                    Campo de assinatura
                  </p>
                  <p className="text-sm font-mono text-xs">
                    {signature.signatureFieldName}
                  </p>
                </div>
              )}
            </div>
          </>
        )}

        {/* Extraction Error */}
        {signature.extractionError && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription className="text-xs">
              <strong>Erro na extração:</strong> {signature.extractionError}
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}

export function ViewSignaturesDialog({
  open,
  onOpenChange,
  organizationId,
  documentId,
  versionId,
  versionNumber,
}: ViewSignaturesDialogProps) {
  const { data, isLoading, isError } = useVersionSignaturesQuery({
    organizationId,
    documentId,
    versionId,
    enabled: open,
  });

  const signatures = data?.signatures || [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5" />
            Assinaturas Digitais - Versão {versionNumber}
          </DialogTitle>
          <DialogDescription>
            Assinaturas digitais encontradas nesta versão do documento
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {isLoading && (
            <div className="space-y-4">
              {[1, 2].map((i) => (
                <Card key={i}>
                  <CardHeader>
                    <Skeleton className="h-5 w-1/3" />
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-4 w-1/2" />
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {isError && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                Erro ao carregar assinaturas. Tente novamente.
              </AlertDescription>
            </Alert>
          )}

          {!isLoading && !isError && signatures.length === 0 && (
            <Alert>
              <AlertDescription>
                Nenhuma assinatura digital foi encontrada nesta versão.
              </AlertDescription>
            </Alert>
          )}

          {!isLoading && !isError && signatures.length > 0 && (
            <>
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  {signatures.length}{" "}
                  {signatures.length === 1
                    ? "assinatura encontrada"
                    : "assinaturas encontradas"}
                </p>
              </div>

              <div className="space-y-4">
                {signatures.map((signature) => (
                  <SignatureCard key={signature.id} signature={signature} />
                ))}
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

