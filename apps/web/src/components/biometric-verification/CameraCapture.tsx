"use client";

import { useState, useRef, useEffect } from "react";
import Webcam from "react-webcam";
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
  Camera,
  RotateCcw,
  SwitchCamera,
  Check,
  X,
  AlertCircle,
} from "lucide-react";

interface CameraCaptureProps {
  title: string;
  description: string;
  onCapture: (file: File) => void;
  onCancel: () => void;
  useFrontCamera?: boolean;
  inModal?: boolean;
}

export function CameraCapture({
  title,
  description,
  onCapture,
  onCancel,
  useFrontCamera = false,
  inModal = false,
}: CameraCaptureProps) {
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<"user" | "environment">(
    useFrontCamera ? "user" : "environment"
  );
  const webcamRef = useRef<Webcam>(null);

  // Reset captured image when component is mounted or title changes (new step)
  useEffect(() => {
    setCapturedImage(null);
    setError(null);
    setCameraError(null);
  }, [title]);

  const toggleCamera = () => {
    setFacingMode((prev) => (prev === "user" ? "environment" : "user"));
  };

  const handleUserMediaError = (error: string | DOMException) => {
    if (typeof error === "string") {
      setCameraError(error);
    } else {
      if (
        error.name === "NotAllowedError" ||
        error.name === "PermissionDeniedError"
      ) {
        setCameraError(
          "Permissão de câmera negada. Por favor, permita o acesso à câmera nas configurações do navegador."
        );
      } else if (
        error.name === "NotFoundError" ||
        error.name === "DevicesNotFoundError"
      ) {
        setCameraError("Nenhuma câmera encontrada no dispositivo.");
      } else if (
        error.name === "NotReadableError" ||
        error.name === "TrackStartError"
      ) {
        setCameraError(
          "Câmera já está em uso por outro aplicativo. Feche outros aplicativos que possam estar usando a câmera."
        );
      } else {
        setCameraError(
          `Erro ao acessar a câmera: ${error.message || "Erro desconhecido"}`
        );
      }
    }
  };

  const handleWebcamCapture = () => {
    const imageSrc = webcamRef.current?.getScreenshot();
    if (imageSrc) {
      setCapturedImage(imageSrc);
    }
  };

  const dataURLtoFile = (dataUrl: string, filename: string): File => {
    const arr = dataUrl.split(",");
    const mime = arr[0].match(/:(.*?);/)?.[1] || "image/jpeg";
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new File([u8arr], filename, { type: mime });
  };

  const handleConfirm = () => {
    if (!capturedImage) return;

    try {
      // Convert data URL to File
      const file = dataURLtoFile(capturedImage, `photo-${Date.now()}.jpg`);

      onCapture(file);
    } catch {
      setError("Erro ao processar imagem");
    }
  };

  const handleRetake = () => {
    setCapturedImage(null);
    setError(null);
  };

  const containerClass = inModal
    ? "flex flex-col p-4"
    : "flex min-h-screen items-center justify-center p-4";

  return (
    <div className={containerClass}>
      <Card className="w-full max-w-2xl mx-auto">
        <CardHeader>
          <CardTitle className="text-xl">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 p-0">
          {(error || cameraError) && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error || cameraError}</AlertDescription>
            </Alert>
          )}

          {!capturedImage ? (
            <div className="relative overflow-hidden rounded-lg bg-gray-900">
              <Webcam
                key={facingMode}
                ref={webcamRef}
                audio={false}
                screenshotFormat="image/jpeg"
                videoConstraints={{
                  // facingMode: { exact: facingMode },
                  frameRate: { ideal: 30 },
                }}
                onUserMedia={() => {
                  setCameraError(null);
                  console.log(`Camera started successfully: ${facingMode}`);
                }}
                onUserMediaError={handleUserMediaError}
                className="w-full"
                mirrored={facingMode === "user"}
              />
              {/* Botão de captura */}
              <button
                onClick={handleWebcamCapture}
                className="absolute bottom-4 left-1/2 flex h-16 w-16 -translate-x-1/2 items-center justify-center rounded-full bg-white shadow-lg transition-transform hover:scale-110 focus:outline-none focus:ring-4 focus:ring-white focus:ring-opacity-50"
              >
                <Camera className="h-8 w-8 text-primary" />
              </button>

              {/* Botão para trocar câmera */}
              <button
                onClick={toggleCamera}
                className="absolute top-4 left-4 rounded-full bg-black/50 p-3 text-white transition-colors hover:bg-black/70 backdrop-blur-sm"
                title="Trocar câmera"
              >
                <SwitchCamera className="h-5 w-5" />
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="overflow-hidden rounded-lg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={capturedImage} alt="Captured" className="w-full" />
              </div>
              <div className="flex gap-3">
                <Button
                  onClick={handleRetake}
                  variant="outline"
                  size="lg"
                  className="flex-1"
                >
                  <RotateCcw className="mr-2 h-4 w-4" />
                  Tirar Novamente
                </Button>
                <Button onClick={handleConfirm} size="lg" className="flex-1">
                  <Check className="mr-2 h-4 w-4" />
                  Confirmar
                </Button>
              </div>
            </div>
          )}

          <Button
            onClick={onCancel}
            variant="ghost"
            size="lg"
            className="w-full"
          >
            <X className="mr-2 h-4 w-4" />
            Voltar
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
