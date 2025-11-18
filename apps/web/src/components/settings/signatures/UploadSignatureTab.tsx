"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { TabsContent } from "@/components/ui/tabs";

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
    <TabsContent value="upload" className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="upload-input">Selecionar Imagem PNG</Label>
        <Input
          id="upload-input"
          type="file"
          accept="image/png"
          onChange={handleFileSelect}
        />
        <p className="text-xs text-muted-foreground">
          Apenas arquivos PNG são aceitos (máx. 2MB)
        </p>
      </div>
      {uploadPreview && (
        <div className="space-y-2">
          <Label>Preview</Label>
          <div className="border rounded-lg p-4 bg-white">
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
        onClick={handleCreate}
        disabled={!uploadedFile || isCreating}
        className="w-full"
      >
        {isCreating ? (
          <>
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            Criando...
          </>
        ) : (
          "Criar Assinatura"
        )}
      </Button>
    </TabsContent>
  );
}
