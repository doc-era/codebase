import Image from "next/image";
import { Shield } from "lucide-react";

export function SignatureHeader() {
  return (
    <header className="sticky top-0 z-50 border-b bg-card">
      <div className="container mx-auto px-4 py-3 sm:px-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Image
              src="/logo/base/icon/base_icon_transparent_background.png"
              alt="Doc Era"
              width={36}
              height={36}
              sizes="36px"
              className="h-9 w-9"
            />
            <div className="hidden sm:block">
              <h1 className="text-lg font-semibold">Doc Era</h1>
              <p className="text-xs text-muted-foreground">Assinatura Segura</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Shield className="h-4 w-4" />
            <span className="hidden sm:inline">Ambiente Seguro</span>
          </div>
        </div>
      </div>
    </header>
  );
}
