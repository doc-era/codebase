"use client";

import React from "react";
import { useOrganizationProduct } from "../../hooks/use-product";

interface WorkflowsFeatureGateProps {
  orgId: string;
  children: React.ReactNode;
  showUpgradePrompt?: boolean;
}

export const WorkflowsFeatureGate: React.FC<WorkflowsFeatureGateProps> = ({
  orgId,
  children,
}) => {
  const hasProduct = useOrganizationProduct(orgId);

  if (!hasProduct("document-workflows")) {
    return null;
  }

  return <>{children}</>;
};
