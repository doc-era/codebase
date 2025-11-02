"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import type { SignerWithPosition } from "./SignaturePositionSelectorClient";

interface SignaturePositionSelectorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pdfUrl: string;
  signers: SignerWithPosition[];
  onConfirm: (signersWithPositions: SignerWithPosition[]) => void;
}

// Dynamically import the client component with no SSR
const SignaturePositionSelectorClient = dynamic(
  () =>
    import("./SignaturePositionSelectorClient").then(
      (mod) => mod.SignaturePositionSelectorClient
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    ),
  }
);

export function SignaturePositionSelector(
  props: SignaturePositionSelectorProps
) {
  return <SignaturePositionSelectorClient {...props} />;
}

export type { SignerWithPosition };
