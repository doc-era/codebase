"use client";

import React from "react";
import { ProductGuard } from "@/components/guards/ProductGuard";

interface WorkflowsFeatureGateProps {
  orgId: string;
  children: React.ReactNode;
  showUpgradePrompt?: boolean;
  /** How a failed subscription load is shown (defaults to a one-line error). */
  errorVariant?: "inline" | "panel";
}

/** Renders children only with the Document Workflows product; shows an error (not nothing) if the plan can't be loaded. */
export const WorkflowsFeatureGate: React.FC<WorkflowsFeatureGateProps> = ({ orgId, children, errorVariant }) => (
  <ProductGuard orgId={orgId} product="document-workflows" errorVariant={errorVariant}>
    {children}
  </ProductGuard>
);
