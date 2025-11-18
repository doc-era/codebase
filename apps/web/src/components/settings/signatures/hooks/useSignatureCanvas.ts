import { useEffect, useRef, useState, useCallback } from "react";

export function useSignatureCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const updatePreview = useCallback(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      setPreview(canvas.toDataURL("image/png"));
    }
  }, []);

  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      setPreview(null);
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let isDrawingLocal = false;
    let lastX = 0;
    let lastY = 0;

    // Get context - always get it fresh to avoid stale context issues
    const getContext = (): CanvasRenderingContext2D | null => {
      return canvas.getContext("2d");
    };

    // Initialize canvas size
    const initCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      // If canvas is not visible yet, use default size
      const displayWidth = rect.width > 0 ? rect.width : 600;
      const displayHeight = 200;

      // Set CSS size
      canvas.style.width = `${displayWidth}px`;
      canvas.style.height = `${displayHeight}px`;

      // Set actual size in memory
      canvas.width = displayWidth;
      canvas.height = displayHeight;

      const ctx = getContext();
      if (!ctx) return;

      // Set drawing styles
      ctx.strokeStyle = "#000000";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
    };

    // Initialize immediately
    initCanvas();

    // Also try to reinitialize after a short delay in case canvas wasn't visible
    const timeoutId = setTimeout(() => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && canvas.width !== rect.width) {
        initCanvas();
      }
    }, 200);

    const getCoordinates = (e: MouseEvent | TouchEvent) => {
      const rect = canvas.getBoundingClientRect();

      if ("touches" in e) {
        return {
          x: e.touches[0].clientX - rect.left,
          y: e.touches[0].clientY - rect.top,
        };
      } else {
        return {
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
        };
      }
    };

    const startDrawing = (e: MouseEvent | TouchEvent) => {
      e.preventDefault();
      const ctx = getContext();
      if (!ctx) return;

      isDrawingLocal = true;
      const coords = getCoordinates(e);
      lastX = coords.x;
      lastY = coords.y;
    };

    const draw = (e: MouseEvent | TouchEvent) => {
      e.preventDefault();
      if (!isDrawingLocal) return;

      const ctx = getContext();
      if (!ctx) return;

      const coords = getCoordinates(e);

      ctx.beginPath();
      ctx.moveTo(lastX, lastY);
      ctx.lineTo(coords.x, coords.y);
      ctx.stroke();

      lastX = coords.x;
      lastY = coords.y;
      updatePreview();
    };

    const stopDrawing = (e: MouseEvent | TouchEvent) => {
      e.preventDefault();
      if (isDrawingLocal) {
        isDrawingLocal = false;
        updatePreview();
      }
    };

    canvas.addEventListener("mousedown", startDrawing);
    canvas.addEventListener("mousemove", draw);
    canvas.addEventListener("mouseup", stopDrawing);
    canvas.addEventListener("mouseleave", stopDrawing);
    canvas.addEventListener("touchstart", startDrawing, { passive: false });
    canvas.addEventListener("touchmove", draw, { passive: false });
    canvas.addEventListener("touchend", stopDrawing, { passive: false });

    // Reinitialize canvas on resize
    const handleResize = () => {
      initCanvas();
    };
    window.addEventListener("resize", handleResize);

    return () => {
      clearTimeout(timeoutId);
      canvas.removeEventListener("mousedown", startDrawing);
      canvas.removeEventListener("mousemove", draw);
      canvas.removeEventListener("mouseup", stopDrawing);
      canvas.removeEventListener("mouseleave", stopDrawing);
      canvas.removeEventListener("touchstart", startDrawing);
      canvas.removeEventListener("touchmove", draw);
      canvas.removeEventListener("touchend", stopDrawing);
      window.removeEventListener("resize", handleResize);
    };
  }, [updatePreview]);

  return {
    canvasRef,
    preview,
    clearCanvas,
  };
}
