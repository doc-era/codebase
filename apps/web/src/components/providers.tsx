"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { useState } from "react";
import { OrganizationProvider } from "@/contexts/OrganizationContext";
import { HubspotProvider } from "next-hubspot";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000, // 1 minute
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <HubspotProvider>
      <QueryClientProvider client={queryClient}>
        <OrganizationProvider>
          {children}

          <ReactQueryDevtools initialIsOpen={false} />
        </OrganizationProvider>
      </QueryClientProvider>
    </HubspotProvider>
  );
}
