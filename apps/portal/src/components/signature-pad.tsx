"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Eraser } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const WIDTH = 600;
const HEIGHT = 200;
const SCRIPT_FONT =
  "'Snell Roundhand', 'Segoe Script', 'Brush Script MT', 'Apple Chancery', cursive";
const INK = "#0f172a";

type Mode = "type" | "draw";

function toBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/png"),
  );
}

/**
 * Typed or drawn signature rendered to a transparent PNG on a canvas.
 * `onChange` receives the PNG (or null while empty).
 */
export function SignaturePad({
  defaultName = "",
  onChange,
  disabled,
}: {
  defaultName?: string;
  onChange: (png: Blob | null) => void;
  disabled?: boolean;
}) {
  const [mode, setMode] = useState<Mode>("type");
  const [name, setName] = useState(defaultName);
  const typed = useRef(false);
  const [hasDrawing, setHasDrawing] = useState(false);
  const typedRef = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);

  // The name can arrive after mount (profile still loading): fill it until the user types.
  useEffect(() => {
    if (!typed.current) setName(defaultName);
  }, [defaultName]);

  // Typed signature: repaint and emit on every change.
  useEffect(() => {
    if (mode !== "type") return;
    const canvas = typedRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    const text = name.trim();
    if (!text) {
      onChange(null);
      return;
    }
    let size = 96;
    ctx.fillStyle = INK;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.font = `${size}px ${SCRIPT_FONT}`;
    while (ctx.measureText(text).width > WIDTH - 40 && size > 24) {
      size -= 4;
      ctx.font = `${size}px ${SCRIPT_FONT}`;
    }
    ctx.fillText(text, WIDTH / 2, HEIGHT / 2);
    let cancelled = false;
    void toBlob(canvas).then((b) => !cancelled && onChange(b));
    return () => {
      cancelled = true;
    };
  }, [mode, name, onChange]);

  // Switching tabs: the drawn signature (if any) becomes the value again.
  useEffect(() => {
    if (mode !== "draw") return;
    const canvas = drawRef.current;
    if (!canvas) return;
    if (!hasDrawing) onChange(null);
    else void toBlob(canvas).then(onChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const point = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * WIDTH,
      y: ((e.clientY - rect.top) / rect.height) * HEIGHT,
    };
  }, []);

  function onDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    const p = point(e);
    last.current = p;
    const ctx = e.currentTarget.getContext("2d");
    if (ctx) {
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    setHasDrawing(true);
  }

  function onMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current || !last.current) return;
    const ctx = e.currentTarget.getContext("2d");
    if (!ctx) return;
    const p = point(e);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last.current = p;
  }

  function onUp(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    drawing.current = false;
    last.current = null;
    void toBlob(e.currentTarget).then(onChange);
  }

  function clearDrawing() {
    drawRef.current?.getContext("2d")?.clearRect(0, 0, WIDTH, HEIGHT);
    setHasDrawing(false);
    onChange(null);
  }

  const tab = (value: Mode, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === value}
      disabled={disabled}
      onClick={() => setMode(value)}
      className={cn(
        "h-9 flex-1 rounded-de-sm px-3 text-[13px] font-medium outline-none focus-visible:outline-2 focus-visible:outline-de-focus-ring",
        mode === value
          ? "bg-de-surface text-de-ink shadow-sm"
          : "text-de-ink-muted hover:text-de-ink",
      )}
    >
      {label}
    </button>
  );

  return (
    <div className="flex flex-col gap-3">
      <div
        role="tablist"
        aria-label="Como assinar"
        className="flex gap-1 rounded-de-md bg-de-surface-sunken p-1"
      >
        {tab("type", "Digitar")}
        {tab("draw", "Desenhar")}
      </div>

      {/* Both panels stay mounted so a drawing survives switching tabs. */}
      <div className={cn("flex flex-col gap-2", mode !== "type" && "hidden")}>
        <Input
          value={name}
          onChange={(e) => {
            typed.current = true;
            setName(e.target.value);
          }}
          placeholder="Digite seu nome"
          aria-label="Nome para a assinatura"
          maxLength={80}
          disabled={disabled}
        />
        <canvas
          ref={typedRef}
          width={WIDTH}
          height={HEIGHT}
          role="img"
          aria-label={
            name.trim()
              ? `Prévia da assinatura: ${name.trim()}`
              : "Prévia da assinatura"
          }
          className="aspect-[3/1] w-full rounded-de-md border border-de-border bg-white"
        />
      </div>
      <div className={cn("flex flex-col gap-2", mode !== "draw" && "hidden")}>
        <canvas
          ref={drawRef}
          width={WIDTH}
          height={HEIGHT}
          role="img"
          aria-label="Área para desenhar a assinatura"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          className="aspect-[3/1] w-full cursor-crosshair touch-none rounded-de-md border border-de-border bg-white"
        />
        <div className="flex items-center justify-between gap-2 text-xs text-de-ink-subtle">
          <span>Desenhe com o dedo, a caneta ou o mouse.</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={clearDrawing}
            disabled={!hasDrawing || disabled}
          >
            <Eraser />
            Limpar
          </Button>
        </div>
      </div>
    </div>
  );
}
