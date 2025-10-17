"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";

export default function SettingsPage() {
  const params = useParams();
  const router = useRouter();
  const orgId = params.orgId as string;

  useEffect(() => {
    // Redireciona para a página general por padrão
    router.replace(`/dashboard/${orgId}/settings/general`);
  }, [orgId, router]);

  return null;
}
