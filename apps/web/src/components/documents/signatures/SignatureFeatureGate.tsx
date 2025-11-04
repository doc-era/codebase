"use client";

import { ReactNode } from "react";
import { useOrganizationProduct } from "@/hooks/use-product";

interface SignatureFeatureGateProps {
  children: ReactNode;
  organizationId: string;
}

export function SignatureFeatureGate({
  children,
  organizationId,
}: SignatureFeatureGateProps) {
  const hasProduct = useOrganizationProduct(organizationId);
  const hasSignatureProduct = hasProduct("document-signer");

  if (!hasSignatureProduct) {
    return null;
  }

  return <>{children}</>;
}
