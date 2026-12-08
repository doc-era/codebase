"use client";

import { useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Loader2, Upload, FileKey } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useUploadCertificateMutation } from "@/hooks/api/certificates/use-upload-certificate.mutation";

const uploadCertificateSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório").max(255, "Nome muito longo"),
  password: z.string().min(1, "Senha é obrigatória"),
  certificateFile: z.string().min(1, "Selecione um arquivo de certificado"),
});

type FormData = z.infer<typeof uploadCertificateSchema>;

interface UploadCertificateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function UploadCertificateDialog({
  open,
  onOpenChange,
}: UploadCertificateDialogProps) {
  const [selectedFileName, setSelectedFileName] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadMutation = useUploadCertificateMutation();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
    setValue,
  } = useForm<FormData>({
    resolver: zodResolver(uploadCertificateSchema),
    defaultValues: {
      name: "",
      password: "",
      certificateFile: "",
    },
  });

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Check file extension
    const allowedExtensions = [".p12", ".pfx"];
    const fileExtension = file.name.toLowerCase().slice(file.name.lastIndexOf("."));
    
    if (!allowedExtensions.includes(fileExtension)) {
      alert("Por favor, selecione um arquivo .p12 ou .pfx");
      event.target.value = "";
      return;
    }

    setSelectedFileName(file.name);

    // Convert file to base64
    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target?.result as string;
      // Remove data URL prefix (e.g., "data:application/x-pkcs12;base64,")
      const base64Data = base64.split(",")[1];
      setValue("certificateFile", base64Data);
    };
    reader.readAsDataURL(file);
  };

  const onSubmit = async (data: FormData) => {
    try {
      await uploadMutation.mutateAsync(data);
      reset();
      setSelectedFileName("");
      onOpenChange(false);
    } catch (error) {
      // Error is handled by mutation
      console.error("Failed to upload certificate:", error);
    }
  };

  const handleDialogClose = (open: boolean) => {
    if (!open && !isSubmitting) {
      reset();
      setSelectedFileName("");
    }
    onOpenChange(open);
  };

  return (
    <Dialog open={open} onOpenChange={handleDialogClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileKey className="h-5 w-5" />
            Adicionar certificado digital
          </DialogTitle>
          <DialogDescription>
            Envie seu certificado digital ICP-Brasil (e-CPF ou e-CNPJ) para usar em
            assinaturas digitais.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nome do Certificado</Label>
            <Input
              id="name"
              {...register("name")}
              placeholder="Ex: Meu Certificado e-CPF"
              disabled={isSubmitting}
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="certificateFile">Arquivo do Certificado (.p12 ou .pfx)</Label>
            <div className="flex gap-2">
              <Input
                type="text"
                value={selectedFileName}
                placeholder="Nenhum arquivo selecionado"
                readOnly
                disabled={isSubmitting}
                className="flex-1"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={isSubmitting}
              >
                <Upload className="h-4 w-4 mr-2" />
                Selecionar
              </Button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".p12,.pfx"
              onChange={handleFileChange}
              className="hidden"
            />
            {errors.certificateFile && (
              <p className="text-sm text-destructive">
                {errors.certificateFile.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Senha do Certificado</Label>
            <Input
              id="password"
              type="password"
              {...register("password")}
              placeholder="Digite a senha do certificado"
              disabled={isSubmitting}
              autoComplete="new-password"
            />
            {errors.password && (
              <p className="text-sm text-destructive">{errors.password.message}</p>
            )}
          </div>

          <Alert>
            <AlertDescription className="text-xs">
              <strong>Segurança:</strong> Seu certificado e senha são criptografados com
              AES-256-GCM antes de serem armazenados no banco de dados.
            </AlertDescription>
          </Alert>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleDialogClose(false)}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Adicionar certificado
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

