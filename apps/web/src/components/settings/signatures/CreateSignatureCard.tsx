"use client";

import { Panel, PanelHeader } from "@/components/de";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Type, Upload, PenTool } from "lucide-react";
import { TextSignatureTab } from "./TextSignatureTab";
import { UploadSignatureTab } from "./UploadSignatureTab";
import { DrawSignatureTab } from "./DrawSignatureTab";
import { signatureTabClass } from "./constants";

interface CreateSignatureCardProps {
  onCreateText: (data: { name: string; font: string }) => Promise<void>;
  onCreateUpload: (file: File) => Promise<void>;
  onCreateDraw: (drawData: string) => Promise<void>;
  isCreating: boolean;
}

export function CreateSignatureCard({
  onCreateText,
  onCreateUpload,
  onCreateDraw,
  isCreating,
}: CreateSignatureCardProps) {
  return (
    <Panel aria-label="Criar nova assinatura" className="self-start">
      <PanelHeader size="sm" title="Criar nova assinatura" description="Escolha um método para criar sua assinatura." />
      <div className="p-5">
        <Tabs defaultValue="text" className="w-full">
          <TabsList className="flex h-auto w-full gap-1 rounded-de-md bg-de-surface-sunken p-1">
            <TabsTrigger value="text" className={signatureTabClass}>
              <Type strokeWidth={1.75} aria-hidden="true" />
              Texto
            </TabsTrigger>
            <TabsTrigger value="upload" className={signatureTabClass}>
              <Upload strokeWidth={1.75} aria-hidden="true" />
              Enviar imagem
            </TabsTrigger>
            <TabsTrigger value="draw" className={signatureTabClass}>
              <PenTool strokeWidth={1.75} aria-hidden="true" />
              Desenhar
            </TabsTrigger>
          </TabsList>

          <div className="mt-4">
            <TextSignatureTab onCreate={onCreateText} isCreating={isCreating} />
            <UploadSignatureTab onCreate={onCreateUpload} isCreating={isCreating} />
            <DrawSignatureTab onCreate={onCreateDraw} isCreating={isCreating} />
          </div>
        </Tabs>
      </div>
    </Panel>
  );
}
