import { Building2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface AuthLogoProps {
  className?: string;
}

export function AuthLogo({ className }: AuthLogoProps) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <Building2 className="h-8 w-8 text-primary" />
      <span className="text-xl font-semibold">Shopee</span>
    </div>
  );
}
