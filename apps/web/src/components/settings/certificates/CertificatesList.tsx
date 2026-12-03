"use client";

import { AlertCircle, KeyRound } from "lucide-react";
import { Panel, PanelEmpty, SkeletonLine } from "@/components/de";
import { CertificateCard } from "./CertificateCard";
import { useCertificatesQuery } from "@/hooks/api/certificates/use-certificates.query";

export function CertificatesList() {
  const { data: certificates, isLoading, isError } = useCertificatesQuery();

  if (isLoading) {
    return (
      <Panel className="flex flex-col gap-3 p-6" aria-busy="true" aria-label="Carregando certificados">
        <SkeletonLine className="h-10 w-full" />
        <SkeletonLine className="h-16 w-full" />
      </Panel>
    );
  }

  if (isError) {
    return (
      <div role="alert" className="flex gap-3 rounded-de-md bg-de-danger-soft px-4 py-3 font-de-sans text-sm text-de-ink">
        <AlertCircle className="mt-0.5 size-4 shrink-0 text-de-danger" aria-hidden="true" />
        Não foi possível carregar os certificados. Recarregue a página para tentar de novo.
      </div>
    );
  }

  if (!certificates || certificates.length === 0) {
    return (
      <Panel>
        <PanelEmpty icon={<KeyRound strokeWidth={1.75} />} title="Nenhum certificado cadastrado">
          Adicione um certificado ICP-Brasil (.p12 ou .pfx) para assinar documentos digitalmente.
        </PanelEmpty>
      </Panel>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {certificates.map((certificate) => (
        <CertificateCard key={certificate.id} certificate={certificate} />
      ))}
    </div>
  );
}
