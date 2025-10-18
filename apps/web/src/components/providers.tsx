"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { useState } from "react";
import { OrganizationProvider } from "@/contexts/OrganizationContext";
import { StripeProvider } from "./providers/StripeProvider";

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
    <QueryClientProvider client={queryClient}>
      <OrganizationProvider>
        <StripeProvider>
          {children}
          <ReactQueryDevtools initialIsOpen={false} />
        </StripeProvider>
      </OrganizationProvider>
    </QueryClientProvider>
  );
}
