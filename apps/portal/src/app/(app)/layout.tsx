"use client";

import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { usePortalMe } from "@/hooks/use-portal-me";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: me } = usePortalMe();

  async function logout() {
    try {
      await api.post("/auth/logout");
    } catch {
      // A failed logout call (e.g. stale CSRF cookie) must not trap the user
      // in the app: leave anyway; the session cookie expires on its own.
    } finally {
      queryClient.clear();
      router.replace("/entrar");
    }
  }

  const person = me?.representativeName || me?.customerName;

  return (
    <div className="min-h-screen bg-de-canvas">
      <header className="border-b border-de-border bg-de-surface">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3">
          <div className="min-w-0">
            {me ? (
              <>
                <p className="truncate text-sm font-semibold text-de-ink">{me.organizationName}</p>
                <p className="truncate text-xs text-de-ink-muted">
                  {person}
                  {me.representativeName && me.customerName ? ` · ${me.customerName}` : ""}
                </p>
              </>
            ) : (
              <div className="space-y-1">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-28" />
              </div>
            )}
          </div>
          <Button variant="outline" size="sm" onClick={logout}>
            <LogOut />
            Sair
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8">{children}</main>
    </div>
  );
}
