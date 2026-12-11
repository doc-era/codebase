"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect, useState } from "react";

// Rendered outside the next-intl provider (the root layout is gone), so the
// copy is a static pair, picked from the <html lang> the layout rendered.
const COPY = {
  "pt-BR": {
    title: "Algo deu errado",
    body: "Ocorreu um erro inesperado. Tente novamente em instantes.",
    retry: "Tentar novamente",
  },
  en: {
    title: "Something went wrong",
    body: "An unexpected error occurred. Please try again in a moment.",
    retry: "Try again",
  },
} as const;

type CopyLocale = keyof typeof COPY;

// Last-resort boundary for render errors in the root layout: reports to
// Sentry and shows a minimal page (the layout, fonts and styles are gone here).
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  // Read the page's language up front (no pt-BR flash before an effect runs).
  const [locale] = useState<CopyLocale>(() => {
    if (typeof document === "undefined") return "pt-BR";
    const lang = document.documentElement.lang;
    return Object.hasOwn(COPY, lang) ? (lang as CopyLocale) : "pt-BR";
  });

  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  const copy = COPY[locale];

  return (
    <html lang={locale}>
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          display: "flex",
          minHeight: "100vh",
          alignItems: "center",
          justifyContent: "center",
          margin: 0,
        }}
      >
        <div style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontSize: 20, marginBottom: 8 }}>{copy.title}</h1>
          <p style={{ color: "#555", marginBottom: 16 }}>{copy.body}</p>
          <button type="button" onClick={() => reset()}>
            {copy.retry}
          </button>
        </div>
      </body>
    </html>
  );
}
