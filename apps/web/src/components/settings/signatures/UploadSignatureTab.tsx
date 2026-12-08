"use client";

import { useState } from "react";
import { Button } from "@/components/de";
import { inputClass, labelClass } from "@/components/customers/ui";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";
import { TabsContent } from "@/components/ui/tabs";
import { signaturePreviewClass } from "./constants";

interface UploadSignatureTabProps {
  onCreate: (file: File) => Promise<void>;
  isCreating: boolean;
}

export function UploadSignatureTab({
  onCreate,
  isCreating,
}: UploadSignatureTabProps) {
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [uploadPreview, setUploadPreview] = useState<string | null>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type === "image/png") {
      setUploadedFile(file);
      const reader = new FileReader();
      reader.onload = (e) => {
        setUploadPreview(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      alert("Por favor, selecione apenas arquivos PNG.");
    }
  };

  const handleCreate = async () => {
    if (!uploadedFile) return;
    await onCreate(uploadedFile);
    // Reset form
    setUploadedFile(null);
    setUploadPreview(null);
    const fileInput = document.getElementById(
      "upload-input"
    ) as HTMLInputElement;
    if (fileInput) fileInput.value = "";
  };

  return (
    <TabsContent value="upload" className="flex flex-col gap-4 font-de-sans text-de-ink">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="upload-input" className={labelClass}>
          Selecionar Imagem PNG
        </label>
        <input
          id="upload-input"
          type="file"
          accept="image/png"
          onChange={handleFileSelect}
          className={cn(
            inputClass,
            "py-1.5 file:mr-3 file:h-6 file:rounded-de-sm file:border-0 file:bg-de-surface-sunken file:px-2 file:text-[13px] file:font-medium file:text-de-ink"
          )}
        />
        <p className="m-0 text-xs leading-4 text-de-ink-muted">
          Apenas arquivos PNG são aceitos (máx. 2MB)
        </p>
      </div>
      {uploadPreview && (
        <div className="flex flex-col gap-1.5">
          <span className={labelClass}>Preview</span>
          <div className={signaturePreviewClass}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={uploadPreview}
              alt="Preview"
              className="max-w-full h-auto"
            />
          </div>
        </div>
      )}
      <Button
        variant="primary"
        onClick={handleCreate}
        disabled={!uploadedFile || isCreating}
        className="w-full"
      >
        {isCreating ? (
          <>
            <Loader2 className="animate-spin" aria-hidden="true" />
            Criando...
          </>
        ) : (
          "Criar Assinatura"
        )}
      </Button>
    </TabsContent>
  );
}
