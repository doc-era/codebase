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
    let initTimeout: NodeJS.Timeout | null = null;

    // Get context - always get it fresh to avoid stale context issues
    const getContext = (): CanvasRenderingContext2D | null => {
      return canvas.getContext("2d");
    };

    // Initialize canvas size
    const initCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0) return; // Canvas not visible yet

      const displayWidth = Math.floor(rect.width);
      const displayHeight = 200;

      // Only update if size actually changed to avoid clearing canvas unnecessarily
      if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
        // Set actual size in memory (must match CSS size for correct coordinates)
        canvas.width = displayWidth;
        canvas.height = displayHeight;

        const ctx = getContext();
        if (!ctx) return;

        // Set drawing styles
        ctx.strokeStyle = "#000000";
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
      }
    };

    // Initialize canvas when it becomes visible
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            // Canvas is visible, initialize it
            setTimeout(() => {
              initCanvas();
            }, 50);
          }
        });
      },
      { threshold: 0.1 }
    );

    observer.observe(canvas);

    // Try to initialize immediately if canvas is already visible
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0) {
      initCanvas();
    } else {
      // Try again after a delay if not visible yet
      initTimeout = setTimeout(() => {
        initCanvas();
      }, 200);
    }

    const getCoordinates = (e: MouseEvent | TouchEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || canvas.width === 0) {
        return { x: 0, y: 0 };
      }

      // Calculate scale factor between CSS size and actual canvas size
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;

      let clientX: number;
      let clientY: number;

      if ("touches" in e) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
      } else {
        clientX = e.clientX;
        clientY = e.clientY;
      }

      return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY,
      };
    };

    const startDrawing = (e: MouseEvent | TouchEvent) => {
      e.preventDefault();

      // Ensure canvas is initialized before drawing
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && (canvas.width === 0 || canvas.height === 0)) {
        initCanvas();
      }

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

    // Reinitialize canvas on resize (but preserve drawing)
    const handleResize = () => {
      initCanvas();
    };
    window.addEventListener("resize", handleResize);

    return () => {
      observer.disconnect();
      if (initTimeout) {
        clearTimeout(initTimeout);
      }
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
