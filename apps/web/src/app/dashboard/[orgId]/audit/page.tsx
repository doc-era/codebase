"use client";

import { use, useEffect } from "react";
import { useRouter } from "next/navigation";

type Props = {
  params: Promise<{ orgId: string }>;
};
export default function AuditPage({ params }: Props) {
  const { orgId } = use(params);
  const router = useRouter();

  useEffect(() => {
    // Redireciona para a página de logs por padrão
    router.replace(`/dashboard/${orgId}/audit/logs`);
  }, [orgId, router]);

  return null;
}
