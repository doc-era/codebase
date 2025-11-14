"use client";

import { redirect } from "next/navigation";
import { use } from "react";

type Props = {
  params: Promise<{ orgId: string }>;
};

export default function AuditPage({ params }: Props) {
  const { orgId } = use(params);

  // Redireciona para a página de logs por padrão
  redirect(`/dashboard/${orgId}/audit/info`);
}
