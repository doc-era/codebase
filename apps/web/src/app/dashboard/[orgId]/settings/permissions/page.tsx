"use client";

import { PermissionsSettings } from "@/components/settings/PermissionsSettings";
import { use } from "react";

type Props = {
  params: Promise<{ orgId: string }>;
};

export default function PermissionsSettingsPage({ params }: Props) {
  const { orgId } = use(params);

  return <PermissionsSettings orgId={orgId} />;
}
