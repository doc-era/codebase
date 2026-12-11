import { ReactNode, Suspense } from "react";
import { useTranslations } from "next-intl";
import { PublicLanguageSwitcher } from "@/components/i18n/PublicLanguageSwitcher";

interface AuthLayoutProps {
  children: ReactNode;
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  const t = useTranslations();
  return (
    <Suspense fallback={<div>{t("auth.layout.loading")}</div>}>
      <div className="relative h-dvh lg:grid lg:grid-cols-2">
        {children}
        <PublicLanguageSwitcher className="fixed top-3 right-3 z-10 rounded-de-md bg-de-surface/90 px-1.5 shadow-de-sm" />
      </div>
    </Suspense>
  );
}
