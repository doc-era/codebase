"use client";

import { useState } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Trash2, Shield, CheckCircle2, AlertCircle } from "lucide-react";
import { UserCertificate, CertificateType } from "@/types/certificate";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useDeleteCertificateMutation } from "@/hooks/api/certificates/use-delete-certificate.mutation";

interface CertificateCardProps {
  certificate: UserCertificate;
}

export function CertificateCard({ certificate }: CertificateCardProps) {
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const deleteMutation = useDeleteCertificateMutation();

  const isExpired = !certificate.isValid;
  const validUntilDate = new Date(certificate.validUntil);
  const now = new Date();
  const daysUntilExpiration = Math.ceil(
    (validUntilDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
  );

  const showExpirationWarning =
    daysUntilExpiration <= 30 && daysUntilExpiration > 0;

  const getCertificateTypeBadge = () => {
    switch (certificate.certificateType) {
      case CertificateType.A1:
        return <Badge variant="default">A1</Badge>;
      case CertificateType.A3:
        return <Badge variant="secondary">A3</Badge>;
      default:
        return <Badge variant="outline">Desconhecido</Badge>;
    }
  };

  const getStatusBadge = () => {
    if (isExpired) {
      return (
        <Badge variant="destructive" className="gap-1">
          <AlertCircle className="h-3 w-3" />
          Expirado
        </Badge>
      );
    }

    if (showExpirationWarning) {
      return (
        <Badge
          variant="outline"
          className="gap-1 border-orange-500 text-orange-600"
        >
          <AlertCircle className="h-3 w-3" />
          Expira em {daysUntilExpiration} dias
        </Badge>
      );
    }

    return (
      <Badge
        variant="outline"
        className="gap-1 border-green-500 text-green-600"
      >
        <CheckCircle2 className="h-3 w-3" />
        Válido
      </Badge>
    );
  };

  const handleDelete = async () => {
    await deleteMutation.mutateAsync(certificate.id);
    setShowDeleteDialog(false);
  };

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">{certificate.name}</CardTitle>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowDeleteDialog(true)}
              disabled={deleteMutation.isPending}
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="flex gap-2">
              {getCertificateTypeBadge()}
              {getStatusBadge()}
            </div>

            <div className="space-y-2 text-sm">
              <div>
                <span className="font-medium text-muted-foreground">
                  Titular:
                </span>
                <p className="mt-0.5 break-all">{certificate.subjectName}</p>
              </div>

              <div>
                <span className="font-medium text-muted-foreground">
                  Emissor:
                </span>
                <p className="mt-0.5 break-all">{certificate.issuerName}</p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="font-medium text-muted-foreground">
                    Válido de:
                  </span>
                  <p className="mt-0.5">
                    {format(new Date(certificate.validFrom), "dd/MM/yyyy", {
                      locale: ptBR,
                    })}
                  </p>
                </div>
                <div>
                  <span className="font-medium text-muted-foreground">
                    Válido até:
                  </span>
                  <p className="mt-0.5">
                    {format(validUntilDate, "dd/MM/yyyy", { locale: ptBR })}
                  </p>
                </div>
              </div>

              {certificate.metadata?.documentType && (
                <div>
                  <span className="font-medium text-muted-foreground">
                    Tipo:
                  </span>
                  <p className="mt-0.5">
                    {String(certificate.metadata.documentType)}
                  </p>
                </div>
              )}

              {(certificate.metadata?.cpf || certificate.metadata?.cnpj) && (
                <div>
                  <span className="font-medium text-muted-foreground">
                    {certificate.metadata?.cpf ? "CPF:" : "CNPJ:"}
                  </span>
                  <p className="mt-0.5 font-mono">
                    {String(
                      certificate.metadata?.cpf || certificate.metadata?.cnpj
                    )}
                  </p>
                </div>
              )}

              <div>
                <span className="font-medium text-muted-foreground">
                  Número de série:
                </span>
                <p className="mt-0.5 font-mono text-xs break-all">
                  {certificate.serialNumber}
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deletar certificado?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja deletar o certificado &quot;
              {certificate.name}&quot;? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Deletar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
