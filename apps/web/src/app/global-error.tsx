"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

// Last-resort boundary for render errors in the root layout: reports to
// Sentry and shows a minimal page (the layout, fonts and styles are gone here).
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="pt-BR">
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
          <h1 style={{ fontSize: 20, marginBottom: 8 }}>Algo deu errado</h1>
          <p style={{ color: "#555", marginBottom: 16 }}>
            Ocorreu um erro inesperado. Tente novamente em instantes.
          </p>
          <button type="button" onClick={() => reset()}>
            Tentar novamente
          </button>
        </div>
      </body>
    </html>
  );
}
