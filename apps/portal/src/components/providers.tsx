"use client";

import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { setErrorDefaults } from "@/lib/api";

/** Hands the translated generic/network error messages to `getErrorMessage`. */
function ErrorMessageDefaults() {
  const t = useTranslations();
  const generic = t("portal.errors.generic");
  const network = t("portal.errors.network");
  useEffect(() => {
    setErrorDefaults({ generic, network });
  }, [generic, network]);
  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 30_000, retry: false, refetchOnWindowFocus: false } },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <ErrorMessageDefaults />
      {children}
    </QueryClientProvider>
  );
}
