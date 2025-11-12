"use client";

import { useState, useRef, useEffect } from "react";
import Webcam from "react-webcam";

interface CameraCaptureProps {
  title: string;
  description: string;
  onCapture: (file: File) => void;
  onCancel: () => void;
  useFrontCamera?: boolean;
}

export function CameraCapture({
  title,
  description,
  onCapture,
  onCancel,
  useFrontCamera = false,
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
    console.error("Camera error:", error);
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
    } catch (err) {
      setError("Erro ao processar imagem");
    }
  };

  const handleRetake = () => {
    setCapturedImage(null);
    setError(null);
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-lg bg-white p-6 shadow-xl">
        <h2 className="mb-2 text-2xl font-bold text-gray-900">{title}</h2>
        <p className="mb-6 text-gray-600">{description}</p>

        {(error || cameraError) && (
          <div className="mb-4 rounded-lg bg-red-50 p-4 text-red-800">
            {error || cameraError}
          </div>
        )}

        {!capturedImage ? (
          <div className="relative overflow-hidden rounded-lg bg-gray-900">
            <Webcam
              key={facingMode}
              ref={webcamRef}
              audio={false}
              screenshotFormat="image/jpeg"
              videoConstraints={{
                facingMode: { exact: facingMode },
              }}
              onUserMedia={() => {
                setCameraError(null);
                console.log(`Camera started successfully: ${facingMode}`);
              }}
              onUserMediaError={handleUserMediaError}
              className="w-full"
              mirrored={facingMode === "user"}
            />
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <div className="text-white text-sm bg-black bg-opacity-50 px-4 py-2 rounded-lg mb-4">
                {facingMode === "user" ? "Câmera Frontal" : "Câmera Traseira"}
              </div>
            </div>

            {/* Botão de captura */}
            <button
              onClick={handleWebcamCapture}
              className="absolute bottom-4 left-1/2 flex h-16 w-16 -translate-x-1/2 items-center justify-center rounded-full bg-white shadow-lg transition-transform hover:scale-110 focus:outline-none focus:ring-4 focus:ring-white focus:ring-opacity-50"
            >
              <div className="h-14 w-14 rounded-full border-4 border-indigo-600"></div>
            </button>

            {/* Botão para trocar câmera */}
            <button
              onClick={toggleCamera}
              className="absolute top-4 left-4 rounded-full bg-black bg-opacity-50 p-3 text-white transition-colors hover:bg-opacity-70"
              title="Trocar câmera"
            >
              <svg
                className="h-6 w-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-lg">
              <img src={capturedImage} alt="Captured" className="w-full" />
            </div>
            <div className="flex gap-3">
              <button
                onClick={handleRetake}
                className="flex-1 rounded-lg border-2 border-gray-300 px-6 py-3 font-semibold text-gray-700 transition-colors hover:bg-gray-50"
              >
                Tirar Novamente
              </button>
              <button
                onClick={handleConfirm}
                className="flex-1 rounded-lg bg-indigo-600 px-6 py-3 font-semibold text-white shadow-md transition-colors hover:bg-indigo-700"
              >
                Confirmar
              </button>
            </div>
          </div>
        )}

        <button
          onClick={onCancel}
          className="mt-4 w-full rounded-lg px-6 py-2 text-gray-600 transition-colors hover:bg-gray-100"
        >
          Voltar
        </button>
      </div>
    </div>
  );
}
