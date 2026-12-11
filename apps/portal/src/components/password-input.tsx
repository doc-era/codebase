"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Password field with a show/hide toggle (auth screens, 44px tall). */
export function PasswordInput({ className, ...props }: Omit<React.ComponentProps<"input">, "type">) {
  const t = useTranslations();
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative flex items-center">
      <Input {...props} type={visible ? "text" : "password"} className={cn("pr-12", className)} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? t("portal.auth.hidePassword") : t("portal.auth.showPassword")}
        aria-pressed={visible}
        className="absolute right-1 grid size-9 cursor-pointer place-items-center rounded-de-sm text-de-ink-muted outline-none hover:bg-de-surface-hover hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring"
      >
        {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}
