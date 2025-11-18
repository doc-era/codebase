"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Type, Upload, PenTool, Check, ArrowLeft } from "lucide-react";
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

export function SignatureConfigureStep({
  onCreateText,
  onCreateUpload,
  onCreateDraw,
  onConfirm,
  onBack,
  isCreating,
  signatureImageId,
}: SignatureConfigureStepProps) {
  const [hasCreatedSignature, setHasCreatedSignature] = useState(false);

  const handleCreateText = async (data: { name: string; font: string }) => {
    await onCreateText(data);
    setHasCreatedSignature(true);
  };

  const handleCreateUpload = async (file: File) => {
    await onCreateUpload(file);
    setHasCreatedSignature(true);
  };

  const handleCreateDraw = async (drawData: string) => {
    await onCreateDraw(drawData);
    setHasCreatedSignature(true);
  };

  const canConfirm = hasCreatedSignature || signatureImageId;

  return (
    <div className="space-y-4 sm:space-y-6">
      <Card className="border-2">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <CardTitle className="text-xl sm:text-2xl">
                Configure sua Assinatura
              </CardTitle>
              <CardDescription className="mt-2 text-sm sm:text-base">
                Escolha como deseja criar sua assinatura personalizada
              </CardDescription>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={onBack}
              className="shrink-0"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 sm:space-y-6">
          <Tabs defaultValue="text" className="w-full">
            <TabsList className="grid w-full grid-cols-3 h-auto">
              <TabsTrigger
                value="text"
                className="py-2 sm:py-3 text-xs sm:text-sm"
              >
                <Type className="h-4 w-4 mr-1 sm:mr-2" />
                <span className="hidden sm:inline">Texto</span>
                <span className="sm:hidden">Txt</span>
              </TabsTrigger>
              <TabsTrigger
                value="upload"
                className="py-2 sm:py-3 text-xs sm:text-sm"
              >
                <Upload className="h-4 w-4 mr-1 sm:mr-2" />
                Upload
              </TabsTrigger>
              <TabsTrigger
                value="draw"
                className="py-2 sm:py-3 text-xs sm:text-sm"
              >
                <PenTool className="h-4 w-4 mr-1 sm:mr-2" />
                <span className="hidden sm:inline">Desenhar</span>
                <span className="sm:hidden">Desenho</span>
              </TabsTrigger>
            </TabsList>

            <div className="mt-4 sm:mt-6">
              <TextSignatureTab
                onCreate={handleCreateText}
                isCreating={isCreating}
              />
              <UploadSignatureTab
                onCreate={handleCreateUpload}
                isCreating={isCreating}
              />
              <DrawSignatureTab
                onCreate={handleCreateDraw}
                isCreating={isCreating}
              />
            </div>
          </Tabs>

          {canConfirm && (
            <div className="pt-4 border-t space-y-3">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Check className="h-4 w-4 text-green-600" />
                <span>Assinatura configurada com sucesso!</span>
              </div>
              <Button
                onClick={onConfirm}
                className="w-full h-12 sm:h-11 text-base sm:text-sm"
                size="lg"
              >
                Confirmar e Continuar
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
