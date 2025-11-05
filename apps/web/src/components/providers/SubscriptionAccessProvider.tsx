"use client";

import { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useSubscriptionAccessQuery } from "@/hooks/api/organizations/subscriptions/use-subscription-access.query";
import { usePermissions } from "@/hooks/use-permissions";
import { SubscriptionBlockedModal } from "@/components/subscription/SubscriptionBlockedModal";

interface SubscriptionAccessProviderProps {
  children: ReactNode;
  orgId: string;
}

export const SubscriptionAccessProvider = ({
  children,
  orgId,
}: SubscriptionAccessProviderProps) => {
  const pathname = usePathname();

  const { data: accessData, isLoading } = useSubscriptionAccessQuery(orgId);
  const { hasBillingManage } = usePermissions();

  // Don't block while loading
  if (isLoading || !accessData) {
    return <>{children}</>;
  }

  // If has access, render normally
  if (accessData.hasAccess) {
    return <>{children}</>;
  }

  // No access - check if user is on subscription page
  const isOnSubscriptionPage = pathname?.includes(
    `/dashboard/${orgId}/settings/subscription`
  );

  // If user has billing.manage and is on subscription page, allow access
  if (hasBillingManage && isOnSubscriptionPage) {
    return <>{children}</>;
  }

  // Show blocking modal
  return (
    <>
      {children}
      <SubscriptionBlockedModal
        hasBillingManage={hasBillingManage}
        reason={accessData.reason}
        orgId={orgId}
      />
    </>
  );
};
