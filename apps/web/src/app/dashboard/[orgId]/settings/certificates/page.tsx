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
      {/* Header */}
      <div className="relative overflow-hidden rounded-lg border bg-gradient-to-br from-card via-card to-muted/20 p-4 sm:p-6 shadow-sm">
        {/* Gradiente sutil de fundo */}
        <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5 opacity-50" />
        
        <div className="relative flex flex-col @[600px]:flex-row @[600px]:items-center @[600px]:justify-between gap-4 sm:gap-6">
          <div className="flex-1 min-w-0 space-y-1 sm:space-y-2">
            <h2 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight">
              <span className="bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text text-transparent">
                Certificados Digitais
              </span>
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Gerencie seus certificados digitais ICP-Brasil para assinaturas digitais
            </p>
          </div>
          <Button 
            onClick={() => setShowUploadDialog(true)}
            className="w-full @[600px]:w-auto shadow-sm transition-all duration-200 hover:shadow-md"
          >
            <Plus className="mr-2 h-4 w-4" />
            Adicionar Certificado
          </Button>
        </div>
      </div>

      <CertificatesList />

      <UploadCertificateDialog
        open={showUploadDialog}
        onOpenChange={setShowUploadDialog}
      />
    </div>
  );
}

