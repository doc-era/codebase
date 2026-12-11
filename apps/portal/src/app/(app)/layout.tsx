"use client";

import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { PortalHeader } from "@/components/portal-header";
import { PortalFooter } from "@/components/portal-footer";
import { api } from "@/lib/api";
import { useLocaleSync } from "@/components/locale-sync";
import { usePortalMe } from "@/hooks/use-portal-me";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: me } = usePortalMe();
  // The customer's language (set on another device) wins over this browser's cookie.
  useLocaleSync(me?.language);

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

  return (
    <div className="flex min-h-screen flex-col bg-de-canvas font-de-sans text-de-ink">
      <PortalHeader me={me} onLogout={logout} />
      <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-6 pb-12 sm:px-6 sm:pt-8 sm:pb-16">{children}</main>
      <PortalFooter className="pb-6" />
    </div>
  );
}
