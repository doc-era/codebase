"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/de";
import { inputClass, labelClass } from "@/components/customers/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { TabsContent } from "@/components/ui/tabs";
import { AVAILABLE_FONTS, signaturePreviewClass } from "./constants";

interface TextSignatureTabProps {
  onCreate: (data: { name: string; font: string }) => Promise<void>;
  isCreating: boolean;
}

export function TextSignatureTab({
  onCreate,
  isCreating,
}: TextSignatureTabProps) {
  const t = useTranslations();
  const [textName, setTextName] = useState("");
  const [selectedFont, setSelectedFont] = useState(AVAILABLE_FONTS[0]);
  const [textPreview, setTextPreview] = useState<string | null>(null);

  // Update text preview when name or font changes
  useEffect(() => {
    if (textName && selectedFont) {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (ctx) {
        canvas.width = 400;
        canvas.height = 150;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.font = `48px "${selectedFont}"`;
        ctx.fillStyle = "#000000";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(textName, canvas.width / 2, canvas.height / 2);
        setTextPreview(canvas.toDataURL("image/png"));
      }
    } else {
      setTextPreview(null);
    }
  }, [textName, selectedFont]);

  const handleCreate = async () => {
    if (!textName.trim()) return;
    await onCreate({
      name: textName.trim(),
      font: selectedFont,
    });
    // Reset form
    setTextName("");
    setSelectedFont("Arial");
    setTextPreview(null);
  };

  return (
    <TabsContent value="text" className="flex flex-col gap-4 font-de-sans text-de-ink">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="text-name" className={labelClass}>
          {t("signing.tabs.nameLabel")}
        </label>
        <input
          id="text-name"
          className={inputClass}
          placeholder={t("signing.tabs.namePlaceholder")}
          value={textName}
          onChange={(e) => setTextName(e.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="font-select" className={labelClass}>
          {t("signing.tabs.fontLabel")}
        </label>
        <Select value={selectedFont} onValueChange={setSelectedFont}>
          <SelectTrigger id="font-select" className={inputClass}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {AVAILABLE_FONTS.map((font) => (
              <SelectItem key={font} value={font}>
                <span style={{ fontFamily: font }}>{font}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {textPreview && (
        <div className="flex flex-col gap-1.5">
          <span className={labelClass}>{t("signing.tabs.preview")}</span>
          <div className={signaturePreviewClass}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={textPreview}
              alt={t("signing.tabs.preview")}
              className="max-w-full h-auto"
            />
          </div>
        </div>
      )}
      <Button
        variant="primary"
        onClick={handleCreate}
        disabled={!textName.trim() || isCreating}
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
