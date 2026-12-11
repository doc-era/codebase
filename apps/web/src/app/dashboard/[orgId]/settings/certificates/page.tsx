"use client";

import { useState } from "react";
import { Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/de";
import { SettingsHeader } from "@/components/settings/SettingsSection";
import { CertificatesList } from "@/components/settings/certificates/CertificatesList";
import { UploadCertificateDialog } from "@/components/settings/certificates/UploadCertificateDialog";

export default function CertificatesPage() {
  const t = useTranslations();
  const [uploadOpen, setUploadOpen] = useState(false);

  return (
    <div className="flex flex-col gap-5">
      <SettingsHeader
        title={t("org.certificates.title")}
        description={t("org.certificates.description")}
        action={
          <Button variant="primary" onClick={() => setUploadOpen(true)}>
            <Upload strokeWidth={1.75} aria-hidden="true" />
            {t("org.certificates.add")}
          </Button>
        }
      />
      <CertificatesList />
      <UploadCertificateDialog open={uploadOpen} onOpenChange={setUploadOpen} />
    </div>
  );
}
