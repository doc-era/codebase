"use client";

import { use } from "react";
import { SecurityOverview } from "@/components/audit/SecurityOverview";

type Props = {
  params: Promise<{ orgId: string }>;
};

export default function SecurityPage({ params }: Props) {
  const { orgId } = use(params);
  return <SecurityOverview orgId={orgId} />;
}
