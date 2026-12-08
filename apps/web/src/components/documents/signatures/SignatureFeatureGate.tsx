"use client";

import { ReactNode } from "react";
import { ProductGuard } from "@/components/guards/ProductGuard";

interface SignatureFeatureGateProps {
  children: ReactNode;
  organizationId: string;
}

/** Renders children only with the Document Signer product; shows an error (not nothing) if the plan can't be loaded. */
export function SignatureFeatureGate({ children, organizationId }: SignatureFeatureGateProps) {
  return (
    <ProductGuard orgId={organizationId} product="document-signer">
      {children}
    </ProductGuard>
  );
}
