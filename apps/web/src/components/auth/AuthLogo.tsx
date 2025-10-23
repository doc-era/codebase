import Image from "next/image";
import { cn } from "@/lib/utils";

interface AuthLogoProps {
  className?: string;
}

export function AuthLogo({ className }: AuthLogoProps) {
  return (
    <div className={cn("flex items-center justify-center", className)}>
      <Image
        className="w-80 md:w-96 lg:w-112 h-auto object-contain"
        src="/logo/base/text/logoname/base_text-logoname_transparent_background.png"
        alt="Doc Era - Gestão Documental"
        width={0}
        height={0}
        sizes="100vw"
        priority
      />
    </div>
  );
}
