"use client";

import { use } from "react";
import { ActivityLog } from "@/components/audit/ActivityLog";

type Props = {
  params: Promise<{ orgId: string }>;
};

export default function AuditInfoPage({ params }: Props) {
  const { orgId } = use(params);
  return <ActivityLog orgId={orgId} />;
}
