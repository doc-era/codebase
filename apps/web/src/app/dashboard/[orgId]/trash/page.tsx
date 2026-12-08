"use client";

import { use } from "react";
import { TrashList } from "@/components/trash/TrashList";

type Props = {
  params: Promise<{ orgId: string }>;
};

export default function TrashPage({ params }: Props) {
  const { orgId } = use(params);
  return <TrashList organizationId={orgId} />;
}
