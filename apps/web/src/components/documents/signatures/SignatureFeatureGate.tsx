"use client";

import { ReactNode } from "react";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import Link from "next/link";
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
    return (
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>Funcionalidade Não Disponível</AlertTitle>
        <AlertDescription className="space-y-2">
          <p>
            O módulo de Assinatura Digital não está disponível no seu plano
            atual.
          </p>
          <Button asChild size="sm">
            <Link href={`/dashboard/${organizationId}/settings/subscription`}>
              Fazer Upgrade
            </Link>
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  return <>{children}</>;
}
