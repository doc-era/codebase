"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { CertificatesList } from "@/components/settings/certificates/CertificatesList";
import { UploadCertificateDialog } from "@/components/settings/certificates/UploadCertificateDialog";

export default function CertificatesPage() {
  const [showUploadDialog, setShowUploadDialog] = useState(false);

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold">Certificados Digitais</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Gerencie seus certificados digitais ICP-Brasil para assinaturas
              digitais
            </p>
          </div>
          <Button onClick={() => setShowUploadDialog(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Adicionar Certificado
          </Button>
        </div>
      </div>

      <Separator />

      <CertificatesList />

      <UploadCertificateDialog
        open={showUploadDialog}
        onOpenChange={setShowUploadDialog}
      />
    </div>
  );
}

