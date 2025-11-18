"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { TabsContent } from "@/components/ui/tabs";
import { AVAILABLE_FONTS } from "./constants";

interface TextSignatureTabProps {
  onCreate: (data: { name: string; font: string }) => Promise<void>;
  isCreating: boolean;
}

export function TextSignatureTab({
  onCreate,
  isCreating,
}: TextSignatureTabProps) {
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
    <TabsContent value="text" className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="text-name">Nome</Label>
        <Input
          id="text-name"
          placeholder="Digite seu nome"
          value={textName}
          onChange={(e) => setTextName(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="font-select">Fonte</Label>
        <Select value={selectedFont} onValueChange={setSelectedFont}>
          <SelectTrigger id="font-select">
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
        <div className="space-y-2">
          <Label>Preview</Label>
          <div className="border rounded-lg p-4 bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={textPreview}
              alt="Preview"
              className="max-w-full h-auto"
            />
          </div>
        </div>
      )}
      <Button
        onClick={handleCreate}
        disabled={!textName.trim() || isCreating}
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
