"use client";

import { useParams } from "next/navigation";
import { useSubscriptionQuery } from "@/hooks/api/organizations/subscriptions/use-subscription.query";
import { SubscriptionCard } from "@/components/organizations/SubscriptionCard";
import { Skeleton } from "@/components/ui/skeleton";

export default function SubscriptionSettingsPage() {
  const params = useParams();
  const orgId = params.orgId as string;

  const { data: subscription, isLoading } = useSubscriptionQuery(orgId);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Assinatura</h1>
          <p className="text-muted-foreground">
            Informações sobre a assinatura da organização
          </p>
        </div>
        <Skeleton className="h-[400px] w-full" />
      </div>
    );
  }

  if (!subscription) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Assinatura</h1>
          <p className="text-muted-foreground">
            Informações sobre a assinatura da organização
          </p>
        </div>
        <p>Nenhuma assinatura encontrada</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Assinatura</h1>
        <p className="text-muted-foreground">
          Informações sobre a assinatura da organização
        </p>
      </div>

      <SubscriptionCard subscription={subscription} />
    </div>
  );
}
