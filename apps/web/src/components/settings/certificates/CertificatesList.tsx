"use client";

import { AlertCircle, KeyRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { Panel, PanelEmpty, SkeletonLine } from "@/components/de";
import { CertificateCard } from "./CertificateCard";
import { useCertificatesQuery } from "@/hooks/api/certificates/use-certificates.query";

export function CertificatesList() {
  const t = useTranslations();
  const { data: certificates, isLoading, isError } = useCertificatesQuery();

  if (isLoading) {
    return (
      <Panel className="flex flex-col gap-3 p-6" aria-busy="true" aria-label={t("org.certificates.loadingAria")}>
        <SkeletonLine className="h-10 w-full" />
        <SkeletonLine className="h-16 w-full" />
      </Panel>
    );
  }

  if (isError) {
    return (
      <div role="alert" className="flex gap-3 rounded-de-md bg-de-danger-soft px-4 py-3 font-de-sans text-sm text-de-ink">
        <AlertCircle className="mt-0.5 size-4 shrink-0 text-de-danger" aria-hidden="true" />
        {t("org.certificates.loadError")}
      </div>
    );
  }

  if (!certificates || certificates.length === 0) {
    return (
      <Panel>
        <PanelEmpty icon={<KeyRound strokeWidth={1.75} />} title={t("org.certificates.emptyTitle")}>
          {t("org.certificates.emptyDescription")}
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
