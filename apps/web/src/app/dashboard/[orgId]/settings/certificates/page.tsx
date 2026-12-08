"use client";

import { useState } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/de";
import { SettingsHeader } from "@/components/settings/SettingsSection";
import { CertificatesList } from "@/components/settings/certificates/CertificatesList";
import { UploadCertificateDialog } from "@/components/settings/certificates/UploadCertificateDialog";

export default function CertificatesPage() {
  const [uploadOpen, setUploadOpen] = useState(false);

  return (
    <div className="flex flex-col gap-5">
      <SettingsHeader
        title="Certificados digitais"
        description="Certificados ICP-Brasil (.p12 ou .pfx) usados para assinar documentos digitalmente. Só você vê e usa os seus."
        action={
          <Button variant="primary" onClick={() => setUploadOpen(true)}>
            <Upload strokeWidth={1.75} aria-hidden="true" />
            Adicionar certificado
          </Button>
        }
      />
      <CertificatesList />
      <UploadCertificateDialog open={uploadOpen} onOpenChange={setUploadOpen} />
    </div>
  );
}
