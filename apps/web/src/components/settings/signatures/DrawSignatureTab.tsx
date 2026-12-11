"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/de";
import { labelClass } from "@/components/customers/ui";
import { Loader2 } from "lucide-react";
import { TabsContent } from "@/components/ui/tabs";
import { useSignatureCanvas } from "./hooks/useSignatureCanvas";
import { signaturePreviewClass } from "./constants";

interface DrawSignatureTabProps {
  onCreate: (drawData: string) => Promise<void>;
  isCreating: boolean;
}

export function DrawSignatureTab({
  onCreate,
  isCreating,
}: DrawSignatureTabProps) {
  const t = useTranslations();
  const { canvasRef, preview, clearCanvas } = useSignatureCanvas();

  const handleCreate = async () => {
    if (!preview) return;
    await onCreate(preview);
    // Reset form
    clearCanvas();
  };

  return (
    <TabsContent value="draw" className="flex flex-col gap-4 font-de-sans text-de-ink">
      <div className="flex flex-col gap-1.5">
        <span className={labelClass}>{t("signing.tabs.drawLabel")}</span>
        <div className={signaturePreviewClass}>
          <canvas
            ref={canvasRef}
            className="w-full cursor-crosshair rounded-de-sm border border-dashed border-de-border-strong"
            style={{ touchAction: "none", height: "200px", display: "block" }}
            width={600}
            height={200}
          />
        </div>
        <Button onClick={clearCanvas} className="w-full">
          {t("signing.tabs.clear")}
        </Button>
      </div>
      {preview && (
        <div className="flex flex-col gap-1.5">
          <span className={labelClass}>{t("signing.tabs.preview")}</span>
          <div className={signaturePreviewClass}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt={t("signing.tabs.preview")} className="max-w-full h-auto" />
          </div>
        </div>
      )}
      <Button
        variant="primary"
        onClick={handleCreate}
        disabled={!preview || isCreating}
        className="w-full"
      >
        {isCreating ? (
          <>
            <Loader2 className="animate-spin" aria-hidden="true" />
            {t("signing.tabs.creating")}
          </>
        ) : (
          t("signing.tabs.create")
        )}
      </Button>
    </TabsContent>
  );
}
