"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";

export default function AuditPage() {
  const params = useParams();
  const router = useRouter();
  const orgId = params.orgId as string;

  useEffect(() => {
    // Redireciona para a página de logs por padrão
    router.replace(`/dashboard/${orgId}/audit/logs`);
  }, [orgId, router]);

  return null;
}

