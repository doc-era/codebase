import { ReactNode, Suspense } from "react";
import { PublicLanguageSwitcher } from "@/components/i18n/PublicLanguageSwitcher";

interface AuthLayoutProps {
  children: ReactNode;
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <Suspense fallback={<div>Carregando…</div>}>
      <div className="relative h-dvh lg:grid lg:grid-cols-2">
        {children}
        <PublicLanguageSwitcher className="fixed top-3 right-3 z-10 rounded-de-md bg-de-surface/90 px-1.5 shadow-de-sm" />
      </div>
    </Suspense>
  );
}
