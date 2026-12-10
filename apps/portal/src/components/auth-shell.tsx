"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, isNotFound } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Centered card used by the auth screens. Shows the organization's name (from
 * /api/context) and sends the visitor to the not-found page when the portal
 * does not exist or is turned off.
 */
export function AuthShell({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [organizationName, setOrganizationName] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .get<{ organizationName: string }>("/context")
      .then((res) => active && setOrganizationName(res.data.organizationName))
      .catch((error) => {
        if (active && isNotFound(error)) router.replace("/nao-encontrado");
      });
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-de-canvas px-4 py-10">
      <div className="w-full max-w-sm rounded-xl border border-de-border bg-de-surface p-6 shadow-sm">
        <div className="mb-6 space-y-1">
          {organizationName ? (
            <p className="text-sm font-medium text-de-ink-muted">{organizationName}</p>
          ) : (
            <Skeleton className="h-5 w-40" />
          )}
          <h1 className="text-2xl font-semibold text-de-ink">{title}</h1>
          {description && <p className="text-sm text-de-ink-muted">{description}</p>}
        </div>
        {children}
      </div>
    </main>
  );
}
