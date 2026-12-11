"use client";

import { useState, useRef, useEffect } from "react";
import { useTranslations } from "next-intl";
import Webcam from "react-webcam";
import { Camera, Check, RotateCcw, SwitchCamera } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/de";
import { Notice, StepFrame } from "./StepFrame";

interface CameraCaptureProps {
  title: string;
  description: string;
  onCapture: (file: File) => void;
  onCancel: () => void;
  step: number;
  kind: "document" | "selfie";
  useFrontCamera?: boolean;
  inModal?: boolean;
}

export function CameraCapture({
  title,
  description,
  onCapture,
  onCancel,
  step,
  kind,
  useFrontCamera = false,
  inModal = false,
}: CameraCaptureProps) {
  const t = useTranslations();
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
        setCameraError(t("signing.biometric.camera.denied"));
      } else if (
        error.name === "NotFoundError" ||
        error.name === "DevicesNotFoundError"
      ) {
        setCameraError(t("signing.biometric.camera.notFound"));
      } else if (
        error.name === "NotReadableError" ||
        error.name === "TrackStartError"
      ) {
        setCameraError(t("signing.biometric.camera.inUse"));
      } else {
        setCameraError(
          t("signing.biometric.camera.generic", {
            message: error.message || t("signing.biometric.flow.unknownError"),
          })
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
      setError(t("signing.biometric.camera.processImage"));
    }
  };

  const handleRetake = () => {
    setCapturedImage(null);
    setError(null);
  };

  return (
    <StepFrame step={step} inModal={inModal} wide title={title} description={description}>
      {(error || cameraError) && <Notice tone="danger">{error || cameraError}</Notice>}

      {!capturedImage ? (
        <div className="relative overflow-hidden rounded-de-md bg-[#0b1020]">
          <Webcam
            key={facingMode}
            ref={webcamRef}
            audio={false}
            screenshotFormat="image/jpeg"
            videoConstraints={{ facingMode: { exact: facingMode } }}
            onUserMedia={() => setCameraError(null)}
            onUserMediaError={handleUserMediaError}
            className="block w-full"
            mirrored={facingMode === "user"}
          />
          {/* Framing guide: a card outline for the document, an oval for the face. */}
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 border-2 border-white/80 shadow-[0_0_0_9999px_rgba(11,16,32,0.35)]",
              kind === "document" ? "aspect-[1.586] w-[78%] rounded-de-md" : "aspect-[3/4] h-[72%] rounded-[50%]"
            )}
          />
          <button
            type="button"
            onClick={toggleCamera}
            aria-label={t("signing.biometric.camera.switch")}
            className="absolute top-3 right-3 grid size-10 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors hover:bg-black/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <SwitchCamera className="size-5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={handleWebcamCapture}
            aria-label={t("signing.biometric.camera.shoot")}
            className="absolute bottom-4 left-1/2 grid size-16 -translate-x-1/2 place-items-center rounded-full border-4 border-white/60 bg-white text-de-brand shadow-de-lg transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <Camera className="size-7" strokeWidth={1.75} />
          </button>
        </div>
      ) : (
        <>
          <div className="overflow-hidden rounded-de-md border border-de-border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={capturedImage}
              alt={kind === "document" ? t("signing.biometric.camera.documentAlt") : t("signing.biometric.camera.selfieAlt")}
              className="block w-full"
            />
          </div>
          <p className="m-0 text-[13px] text-de-ink-muted">
            {kind === "document"
              ? t("signing.biometric.camera.documentCheck")
              : t("signing.biometric.camera.selfieCheck")}
          </p>
          <div className="flex gap-3">
            <Button variant="secondary" size="lg" className="flex-1" onClick={handleRetake}>
              <RotateCcw strokeWidth={1.75} aria-hidden="true" />
              {t("signing.biometric.camera.retake")}
            </Button>
            <Button variant="primary" size="lg" className="flex-1" onClick={handleConfirm}>
              <Check strokeWidth={1.75} aria-hidden="true" />
              {t("signing.biometric.camera.use")}
            </Button>
          </div>
        </>
      )}

      <Button variant="ghost" className="self-center" onClick={onCancel}>
        {t("signing.biometric.camera.back")}
      </Button>
    </StepFrame>
  );
}
