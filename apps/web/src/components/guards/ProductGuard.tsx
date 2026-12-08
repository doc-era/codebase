"use client";

import type { ReactNode } from "react";
import { InlineError, Panel, PanelError } from "@/components/de";
import {
  PRODUCTS_ERROR_MESSAGE,
  useOrganizationProducts,
  type OrganizationProductSlugs,
} from "@/hooks/use-product";

type ProductGuardProps = {
  orgId: string;
  product: OrganizationProductSlugs;
  children: ReactNode;
  /** Shown when the product is known not to be in the plan. */
  inactive?: ReactNode;
  /** Shown while the subscription loads. */
  loading?: ReactNode;
  /** How to show a failed subscription load: a one-line InlineError or a full PanelError. */
  errorVariant?: "inline" | "panel";
};

/**
 * Renders children only when the product is active. A failed subscription
 * load shows an error with retry, never the "not active" fallback.
 */
export function ProductGuard({
  orgId,
  product,
  children,
  inactive = null,
  loading = null,
  errorVariant = "inline",
}: ProductGuardProps) {
  const { productStatus, refetch, isRefetching } = useOrganizationProducts(orgId);
  const status = productStatus(product);

  if (status === "active") return <>{children}</>;
  if (status === "loading") return <>{loading}</>;
  if (status === "error") {
    return errorVariant === "panel" ? (
      <Panel>
        <PanelError title="Não foi possível verificar o seu plano" onRetry={() => refetch()} retrying={isRefetching}>
          {PRODUCTS_ERROR_MESSAGE}
        </PanelError>
      </Panel>
    ) : (
      <InlineError onRetry={() => refetch()} retrying={isRefetching}>
        {PRODUCTS_ERROR_MESSAGE}
      </InlineError>
    );
  }
  return <>{inactive}</>;
}
