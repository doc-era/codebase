"use client";

import { Loader2, FileKey } from "lucide-react";
import { CertificateCard } from "./CertificateCard";
import { useCertificatesQuery } from "@/hooks/api/certificates/use-certificates.query";
import { Alert, AlertDescription } from "@/components/ui/alert";

export function CertificatesList() {
  const { data: certificates, isLoading, isError } = useCertificatesQuery();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          Erro ao carregar certificados. Tente recarregar a página.
        </AlertDescription>
      </Alert>
    );
  }

  if (!certificates || certificates.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="rounded-full bg-muted p-6 mb-4">
          <FileKey className="h-12 w-12 text-muted-foreground" />
        </div>
        <h3 className="text-lg font-semibold mb-2">
          Nenhum certificado cadastrado
        </h3>
        <p className="text-sm text-muted-foreground max-w-md">
          Você ainda não possui certificados digitais cadastrados. Adicione um
          certificado para poder utilizá-lo em assinaturas digitais.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {certificates.map((certificate) => (
        <CertificateCard key={certificate.id} certificate={certificate} />
      ))}
    </div>
  );
}

