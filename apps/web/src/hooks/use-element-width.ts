"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Tracks an element's content width. Returns a callback ref and the width
 * (0 until measured). Used where layout depends on the space a component
 * actually gets, not on the viewport.
 */
export function useElementWidth<T extends HTMLElement>() {
  const [node, setNode] = useState<T | null>(null);
  const [width, setWidth] = useState(0);
  const ref = useCallback((el: T | null) => setNode(el), []);

  useEffect(() => {
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);

  return [ref, width] as const;
}
