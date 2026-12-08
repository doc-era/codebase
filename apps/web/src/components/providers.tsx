"use client";

import { useEffect } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { HubspotProvider } from "next-hubspot";
import { getQueryClient } from "@/lib/query-client";
import { clearLegacyTokens } from "@/lib/session";

export function Providers({ children }: { children: React.ReactNode }) {
  // Browser singleton, so logout() can clear the same cache outside React.
  const queryClient = getQueryClient();

  // Tokens now live in httpOnly cookies: drop any left in localStorage.
  useEffect(() => clearLegacyTokens(), []);

  return (
    <HubspotProvider>
      <QueryClientProvider client={queryClient}>
        {children}

        <ReactQueryDevtools initialIsOpen={false} />
      </QueryClientProvider>
    </HubspotProvider>
  );
}
