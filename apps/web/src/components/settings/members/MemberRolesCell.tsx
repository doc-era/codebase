"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { InlineError } from "@/components/de";
import { useListMemberRolesQuery } from "@/hooks/api/workflows/roles/use-list-member-roles.query";
import { RoleBadge } from "../../workflows/shared/RoleBadge";
import { useOrganizationProducts } from "../../../hooks/use-product";

interface MemberRolesCellProps {
  orgId: string;
  memberId: string;
}

export function MemberRolesCell({ orgId, memberId }: MemberRolesCellProps) {
  const t = useTranslations();
  const {
    productStatus,
    refetch: retryProducts,
    isRefetching: isRetryingProducts,
  } = useOrganizationProducts(orgId);
  const workflowsProduct = productStatus("document-workflows");

  const { data, isLoading, isError, refetch, isRefetching } = useListMemberRolesQuery({
    orgId,
    memberId,
    enabled: workflowsProduct === "active",
  });

  // Roles only exist with Document Workflows; until the plan is known, don't show "no roles".
  if (workflowsProduct === "error") {
    return (
      <InlineError onRetry={() => retryProducts()} retrying={isRetryingProducts} className="px-2 py-1 text-xs">
        {t("org.members.rolesError")}
      </InlineError>
    );
  }

  if (workflowsProduct === "loading" || isLoading) {
    return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />;
  }

  if (isError) {
    return (
      <InlineError onRetry={refetch} retrying={isRefetching} className="px-2 py-1 text-xs">
        {t("org.members.rolesError")}
      </InlineError>
    );
  }

  const roles = data?.roles || [];

  if (roles.length === 0) {
    return <span className="text-sm text-muted-foreground">-</span>;
  }

  return (
    <div className="flex flex-wrap gap-1">
      {roles.slice(0, 2).map((role) => (
        <RoleBadge key={role.id} role={role} size="sm" />
      ))}
      {roles.length > 2 && (
        <span className="text-xs text-muted-foreground">
          +{roles.length - 2}
        </span>
      )}
    </div>
  );
}
