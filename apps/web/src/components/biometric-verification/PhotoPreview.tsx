"use client";

import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  FileImage,
  User,
  Send,
  RotateCcw,
  AlertTriangle,
} from "lucide-react";

interface PhotoPreviewProps {
  documentPhoto: File | null;
  selfiePhoto: File | null;
  onRetakeDocument: () => void;
  onRetakeSelfie: () => void;
  onSubmit: () => void;
  error: string | null;
  inModal?: boolean;
}

export function PhotoPreview({
  documentPhoto,
  selfiePhoto,
  onRetakeDocument,
  onRetakeSelfie,
  onSubmit,
  error,
  inModal = false,
}: PhotoPreviewProps) {
  const [documentPreview, setDocumentPreview] = useState<string | null>(null);
  const [selfiePreview, setSelfiePreview] = useState<string | null>(null);

  useEffect(() => {
    if (documentPhoto) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setDocumentPreview(reader.result as string);
      };
      reader.readAsDataURL(documentPhoto);
    }
  }, [documentPhoto]);

  useEffect(() => {
    if (selfiePhoto) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelfiePreview(reader.result as string);
      };
      reader.readAsDataURL(selfiePhoto);
    }
  }, [selfiePhoto]);

  const containerClass = inModal
    ? "flex flex-col p-4"
    : "flex min-h-screen items-center justify-center p-4";

  return (
    <div className={containerClass}>
      <Card className="w-full max-w-2xl mx-auto">
        <CardHeader>
          <CardTitle className="text-xl">Revisar Fotos</CardTitle>
          <CardDescription>
            Verifique se as fotos estão nítidas e bem iluminadas antes de enviar.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {error && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-4">
            {/* Document Photo */}
            <div className="rounded-lg border p-4">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileImage className="h-5 w-5 text-muted-foreground" />
                  <h3 className="font-semibold">Documento</h3>
                </div>
                <Button
                  onClick={onRetakeDocument}
                  variant="ghost"
                  size="sm"
                >
                  <RotateCcw className="mr-2 h-4 w-4" />
                  Tirar Novamente
                </Button>
              </div>
              {documentPreview && (
                <div className="overflow-hidden rounded-lg">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={documentPreview} alt="Document" className="w-full" />
                </div>
              )}
            </div>

            {/* Selfie Photo */}
            <div className="rounded-lg border p-4">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <User className="h-5 w-5 text-muted-foreground" />
                  <h3 className="font-semibold">Selfie</h3>
                </div>
                <Button
                  onClick={onRetakeSelfie}
                  variant="ghost"
                  size="sm"
                >
                  <RotateCcw className="mr-2 h-4 w-4" />
                  Tirar Novamente
                </Button>
              </div>
              {selfiePreview && (
                <div className="overflow-hidden rounded-lg">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={selfiePreview} alt="Selfie" className="w-full" />
                </div>
              )}
            </div>
          </div>

          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              <strong>Atenção:</strong> Ao clicar em &quot;Enviar para
              Verificação&quot;, suas fotos serão comparadas para confirmar sua
              identidade. Certifique-se de que as imagens estão corretas.
            </AlertDescription>
          </Alert>

          <Button
            onClick={onSubmit}
            disabled={!documentPhoto || !selfiePhoto}
            className="w-full"
            size="lg"
          >
            <Send className="mr-2 h-4 w-4" />
            Enviar para Verificação
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
