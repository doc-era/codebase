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
        width={3125}
        height={1875}
        sizes="(max-width: 768px) 320px, (max-width: 1024px) 384px, 448px"
        priority
      />
    </div>
  );
}
