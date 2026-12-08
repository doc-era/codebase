"use client";

import { useState } from "react";
import { Check, PenTool, Type, Upload } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/de";
import { PublicCard } from "@/components/public/PublicShell";
import { TextSignatureTab } from "@/components/settings/signatures/TextSignatureTab";
import { UploadSignatureTab } from "@/components/settings/signatures/UploadSignatureTab";
import { DrawSignatureTab } from "@/components/settings/signatures/DrawSignatureTab";

interface SignatureConfigureStepProps {
  onCreateText: (data: { name: string; font: string }) => Promise<void>;
  onCreateUpload: (file: File) => Promise<void>;
  onCreateDraw: (drawData: string) => Promise<void>;
  onConfirm: () => void;
  onBack: () => void;
  isCreating: boolean;
  signatureImageId?: string | null;
}

const tabClass =
  "flex-1 gap-1.5 rounded-de-sm py-2 text-[13px] font-medium text-de-ink-muted data-[state=active]:bg-de-surface data-[state=active]:text-de-ink data-[state=active]:shadow-de-sm [&_svg]:size-4";

export function SignatureConfigureStep({
  onCreateText,
  onCreateUpload,
  onCreateDraw,
  onConfirm,
  onBack,
  isCreating,
  signatureImageId,
}: SignatureConfigureStepProps) {
  const [created, setCreated] = useState(false);
  const done = (fn: () => Promise<void>) => async () => {
    await fn();
    setCreated(true);
  };
  const ready = created || !!signatureImageId;

  return (
    <PublicCard
      icon={<PenTool strokeWidth={1.75} />}
      title="Como vai ficar a sua assinatura"
      description="Escreva o seu nome, desenhe com o dedo ou o mouse, ou envie uma imagem. Ela aparece no documento assinado."
    >
      <Tabs defaultValue="text" className="w-full">
        <TabsList className="flex h-auto w-full gap-1 rounded-de-md bg-de-surface-sunken p-1">
          <TabsTrigger value="text" className={tabClass}>
            <Type strokeWidth={1.75} aria-hidden="true" />
            Escrever
          </TabsTrigger>
          <TabsTrigger value="draw" className={tabClass}>
            <PenTool strokeWidth={1.75} aria-hidden="true" />
            Desenhar
          </TabsTrigger>
          <TabsTrigger value="upload" className={tabClass}>
            <Upload strokeWidth={1.75} aria-hidden="true" />
            Enviar imagem
          </TabsTrigger>
        </TabsList>
        <div className="mt-4">
          <TextSignatureTab onCreate={(data) => done(() => onCreateText(data))()} isCreating={isCreating} />
          <DrawSignatureTab onCreate={(data) => done(() => onCreateDraw(data))()} isCreating={isCreating} />
          <UploadSignatureTab onCreate={(file) => done(() => onCreateUpload(file))()} isCreating={isCreating} />
        </div>
      </Tabs>

      {ready && (
        <div className="flex flex-col gap-3 border-t border-de-border pt-4">
          <p className="m-0 inline-flex items-center gap-2 text-de-success">
            <Check className="size-4" aria-hidden="true" />
            Assinatura pronta.
          </p>
          <Button variant="primary" size="lg" className="w-full" onClick={onConfirm}>
            Continuar para o documento
          </Button>
        </div>
      )}
      <Button variant="ghost" size="sm" className="self-start" onClick={onBack}>
        Voltar
      </Button>
    </PublicCard>
  );
}
