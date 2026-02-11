"use client";

import { useState, useCallback } from "react";
import { Upload, Hash } from "lucide-react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ValidationResult } from "@/components/validation/ValidationResult";
import { useValidateDocumentByHash } from "@/hooks/api/validation/use-validate-document-by-hash.mutation";
import { useValidateDocumentByFile } from "@/hooks/api/validation/use-validate-document-by-file.mutation";
import { toast } from "sonner";

export default function ValidatePage() {
  const [hash, setHash] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const validateByHashMutation = useValidateDocumentByHash();
  const validateByFileMutation = useValidateDocumentByFile();

  const handleHashValidation = (e: React.FormEvent) => {
    e.preventDefault();
    if (hash.length !== 64) {
      toast.error("Por favor, insira um hash SHA-256 válido de 64 caracteres");
      return;
    }
    validateByHashMutation.mutate({ hash: hash.toLowerCase() });
  };

  const handleFileChange = (file: File | null) => {
    if (!file) return;

    if (file.type !== "application/pdf") {
      toast.error("Por favor, envie um arquivo PDF");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      toast.error("O tamanho do arquivo deve ser menor que 10MB");
      return;
    }

    setSelectedFile(file);
  };

  const handleFileValidation = () => {
    if (!selectedFile) {
      toast.error("Por favor, selecione um arquivo");
      return;
    }
    validateByFileMutation.mutate(selectedFile);
  };

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileChange(e.dataTransfer.files[0]);
    }
  }, []);

  const result = validateByHashMutation.data || validateByFileMutation.data;
  const isLoading =
    validateByHashMutation.isPending || validateByFileMutation.isPending;
  const error = validateByHashMutation.error || validateByFileMutation.error;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-background to-muted/20 p-4">
      <div className="w-full max-w-2xl space-y-8">
        {/* Header with logo */}
        <div className="flex flex-col items-center space-y-4">
          <Image
            src="/logo/base/icon/base_icon_transparent_background.png"
            alt="Logo"
            width={64}
            height={64}
            sizes="64px"
            className="h-16 w-16"
          />
          <div className="text-center">
            <h1 className="text-2xl font-bold">Validar Documento Assinado</h1>
            <p className="text-sm text-muted-foreground">
              Verifique a autenticidade de documentos assinados através da nossa
              plataforma
            </p>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <Alert variant="destructive">
            <AlertDescription>
              {error instanceof Error
                ? error.message
                : "Documento não encontrado. Por favor, verifique o hash ou arquivo e tente novamente."}
            </AlertDescription>
          </Alert>
        )}

        {/* Results or Form */}
        {result ? (
          <div className="space-y-4">
            <ValidationResult result={result} />
            <div className="flex justify-center">
              <Button
                variant="outline"
                onClick={() => {
                  validateByHashMutation.reset();
                  validateByFileMutation.reset();
                  setHash("");
                  setSelectedFile(null);
                }}
              >
                Validar Outro Documento
              </Button>
            </div>
          </div>
        ) : (
          <Tabs defaultValue="hash" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="hash">
                <Hash className="mr-2 h-4 w-4" />
                Por Hash
              </TabsTrigger>
              <TabsTrigger value="file">
                <Upload className="mr-2 h-4 w-4" />
                Por Arquivo
              </TabsTrigger>
            </TabsList>

            <TabsContent value="hash">
              <Card>
                <CardHeader>
                  <CardTitle>Validar por Hash do Documento</CardTitle>
                  <CardDescription>
                    Digite o hash SHA-256 exibido no seu documento PDF assinado
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleHashValidation} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="hash">Hash do Documento (SHA-256)</Label>
                      <Input
                        id="hash"
                        type="text"
                        placeholder="Digite o hash de 64 caracteres"
                        value={hash}
                        onChange={(e) => {
                          setHash(e.target.value.replaceAll(" ", ""));
                        }}
                        className="font-mono"
                        disabled={isLoading}
                      />
                      <p className="text-xs text-muted-foreground">
                        O hash é uma string hexadecimal de 64 caracteres
                        encontrada no documento assinado
                      </p>
                    </div>
                    <Button
                      type="submit"
                      className="w-full"
                      disabled={isLoading || hash.length !== 64}
                    >
                      {isLoading ? "Validando..." : "Validar Documento"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="file">
              <Card>
                <CardHeader>
                  <CardTitle>Validar por Upload de Arquivo</CardTitle>
                  <CardDescription>
                    Envie seu documento PDF assinado para verificar sua
                    autenticidade
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div
                    className={`relative rounded-lg border-2 border-dashed p-8 transition-colors ${
                      dragActive
                        ? "border-primary bg-primary/5"
                        : "border-muted-foreground/25"
                    }`}
                    onDragEnter={handleDrag}
                    onDragLeave={handleDrag}
                    onDragOver={handleDrag}
                    onDrop={handleDrop}
                  >
                    <div className="flex flex-col items-center gap-4 text-center">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                        <Upload className="h-6 w-6 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">
                          {selectedFile
                            ? selectedFile.name
                            : "Arraste seu PDF aqui ou clique para selecionar"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Tamanho máximo: 10MB
                        </p>
                      </div>
                      <Input
                        type="file"
                        accept="application/pdf"
                        className="hidden"
                        id="file-upload"
                        onChange={(e) =>
                          handleFileChange(e.target.files?.[0] || null)
                        }
                        disabled={isLoading}
                      />
                      <Label htmlFor="file-upload" className="cursor-pointer">
                        <Button type="button" variant="outline" asChild>
                          <span>Selecionar Arquivo</span>
                        </Button>
                      </Label>
                    </div>
                  </div>

                  <Button
                    onClick={handleFileValidation}
                    className="w-full"
                    disabled={isLoading || !selectedFile}
                  >
                    {isLoading ? "Validando..." : "Validar Documento"}
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        )}

        {/* Info Footer */}
        <div className="rounded-lg border bg-muted/50 p-4">
          <h3 className="mb-2 text-sm font-semibold">
            Sobre a Validação de Documentos
          </h3>
          <p className="text-xs text-muted-foreground">
            Este serviço de validação permite verificar se um documento foi
            assinado através da nossa plataforma. Você pode digitar o hash do
            documento exibido no PDF assinado ou fazer upload do arquivo PDF. O
            sistema verificará a autenticidade do documento e exibirá
            informações sobre as assinaturas.
          </p>
        </div>
      </div>
    </div>
  );
}
