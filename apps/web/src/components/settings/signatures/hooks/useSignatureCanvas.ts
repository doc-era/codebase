"use client";

import { useEffect, useRef, useState, useCallback } from "react";

export function useSignatureCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [isCanvasReady, setIsCanvasReady] = useState(false);

  const updatePreview = useCallback(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      setPreview(canvas.toDataURL("image/png"));
    }
  }, []);

  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      console.warn(
        "[SignatureCanvas] Cannot clear canvas - canvas not available"
      );
      return;
    }
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      setPreview(null);
    }
  }, []);

  // Use a callback ref to detect when canvas is mounted
  // This ensures we know exactly when the canvas is available in the DOM
  const setCanvasRef = useCallback((node: HTMLCanvasElement | null) => {
    if (node) {
      canvasRef.current = node;
      // Small delay to ensure DOM is fully ready
      setTimeout(() => {
        setIsCanvasReady(true);
      }, 0);
    } else {
      canvasRef.current = null;
      setIsCanvasReady(false);
    }
  }, []);

  useEffect(() => {
    // Ensure we're in browser environment
    if (typeof window === "undefined") {
      return;
    }

    // Wait for canvas to be ready
    if (!isCanvasReady) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    // Setup canvas - all code inside this function
    const setupCanvas = (): (() => void) => {
      console.log("[SignatureCanvas] Setting up canvas", {
        canvasExists: !!canvas,
        canvasWidth: canvas.width,
        canvasHeight: canvas.height,
        parentElement: !!canvas.parentElement,
      });

      let isDrawingLocal = false;
      let lastX = 0;
      let lastY = 0;

      // Get context - always get it fresh to avoid stale context issues
      const getContext = (): CanvasRenderingContext2D | null => {
        if (!canvas) return null;
        try {
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            console.warn("[SignatureCanvas] Failed to get 2d context");
          }
          return ctx;
        } catch (error) {
          console.error(
            "[SignatureCanvas] Error getting canvas context:",
            error
          );
          return null;
        }
      };

      // Initialize canvas size - simplified and more reliable
      const initCanvas = () => {
        if (!canvas) return;

        const rect = canvas.getBoundingClientRect();
        const displayWidth = Math.max(Math.floor(rect.width), 300); // Minimum 300px
        const displayHeight = 200;

        // Always set size to ensure it's initialized
        canvas.width = displayWidth;
        canvas.height = displayHeight;

        const ctx = getContext();
        if (!ctx) {
          console.error(
            "[SignatureCanvas] Failed to get context after setting size"
          );
          return;
        }

        // Set drawing styles
        ctx.strokeStyle = "#000000";
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
      };

      // Initialize immediately and retry if needed
      const initializeWithRetry = (attempt = 0) => {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0) {
          initCanvas();
        } else if (attempt < 20) {
          // Try up to 20 times (2 seconds total)
          setTimeout(() => initializeWithRetry(attempt + 1), 100);
        } else {
          // Force initialization even if width is 0
          console.warn(
            "[SignatureCanvas] Canvas width is 0, forcing initialization"
          );
          initCanvas();
        }
      };

      // Start initialization
      initializeWithRetry();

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
        e.stopPropagation();

        // Ensure canvas is initialized before drawing
        if (canvas.width === 0 || canvas.height === 0) {
          initCanvas();
        }

        const ctx = getContext();
        if (!ctx) {
          return;
        }

        isDrawingLocal = true;
        const coords = getCoordinates(e);

        // Validate coordinates before starting
        if (isNaN(coords.x) || isNaN(coords.y)) {
          return;
        }

        lastX = coords.x;
        lastY = coords.y;

        // Start drawing immediately at the starting point
        ctx.beginPath();
        ctx.moveTo(lastX, lastY);
        ctx.lineTo(lastX, lastY);
        ctx.stroke();
      };

      const draw = (e: MouseEvent | TouchEvent) => {
        if (!isDrawingLocal) return;

        e.preventDefault();
        e.stopPropagation();

        const ctx = getContext();
        if (!ctx) {
          return;
        }

        const coords = getCoordinates(e);

        // Validate coordinates
        if (isNaN(coords.x) || isNaN(coords.y)) {
          return;
        }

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
        e.stopPropagation();
        if (isDrawingLocal) {
          isDrawingLocal = false;
          updatePreview();
        }
      };

      // Add event listeners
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

      // Return cleanup function
      return () => {
        canvas.removeEventListener("mousedown", startDrawing);
        canvas.removeEventListener("mousemove", draw);
        canvas.removeEventListener("mouseup", stopDrawing);
        canvas.removeEventListener("mouseleave", stopDrawing);
        canvas.removeEventListener("touchstart", startDrawing);
        canvas.removeEventListener("touchmove", draw);
        canvas.removeEventListener("touchend", stopDrawing);
        window.removeEventListener("resize", handleResize);
      };
    };

    // Start setup
    const cleanup = setupCanvas();

    return cleanup;
  }, [updatePreview, isCanvasReady]);

  return {
    canvasRef: setCanvasRef,
    preview,
    clearCanvas,
  };
}
