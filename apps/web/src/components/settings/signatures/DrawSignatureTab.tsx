"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { TabsContent } from "@/components/ui/tabs";
import { useSignatureCanvas } from "./hooks/useSignatureCanvas";

interface DrawSignatureTabProps {
  onCreate: (drawData: string) => Promise<void>;
  isCreating: boolean;
}

export function DrawSignatureTab({
  onCreate,
  isCreating,
}: DrawSignatureTabProps) {
  const { canvasRef, preview, clearCanvas } = useSignatureCanvas();

  // Reinitialize canvas when tab becomes visible
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Wait for tab to be visible, then reinitialize
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            // Canvas is visible, ensure it's properly initialized
            // Use a small delay to ensure the tab is fully rendered
            setTimeout(() => {
              const rect = canvas.getBoundingClientRect();
              if (rect.width > 0) {
                const ctx = canvas.getContext("2d");
                if (ctx) {
                  // Only update if dimensions changed
                  if (canvas.width !== rect.width || canvas.height !== 200) {
                    canvas.width = rect.width;
                    canvas.height = 200;
                    ctx.strokeStyle = "#000000";
                    ctx.lineWidth = 2;
                    ctx.lineCap = "round";
                    ctx.lineJoin = "round";
                  }
                }
              }
            }, 100);
          }
        });
      },
      { threshold: 0.1 }
    );

    observer.observe(canvas);

    return () => {
      observer.disconnect();
    };
  }, [canvasRef]);

  const handleCreate = async () => {
    if (!preview) return;
    await onCreate(preview);
    // Reset form
    clearCanvas();
  };

  return (
    <TabsContent value="draw" className="space-y-4">
      <div className="space-y-2">
        <Label>Desenhe sua assinatura</Label>
        <div className="border rounded-lg p-4 bg-white">
          <canvas
            ref={canvasRef}
            className="w-full border rounded cursor-crosshair"
            style={{ touchAction: "none", height: "200px" }}
          />
        </div>
        <Button variant="outline" onClick={clearCanvas} className="w-full">
          Limpar
        </Button>
      </div>
      {preview && (
        <div className="space-y-2">
          <Label>Preview</Label>
          <div className="border rounded-lg p-4 bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="Preview" className="max-w-full h-auto" />
          </div>
        </div>
      )}
      <Button
        onClick={handleCreate}
        disabled={!preview || isCreating}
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
