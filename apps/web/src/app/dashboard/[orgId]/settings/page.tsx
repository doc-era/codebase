"use client";

import { use, useEffect } from "react";
import { useRouter } from "next/navigation";

type Props = {
  params: Promise<{ orgId: string }>;
};
export default function SettingsPage({ params }: Props) {
  const { orgId } = use(params);
  const router = useRouter();

  useEffect(() => {
    // Redireciona para a página general por padrão
    router.replace(`/dashboard/${orgId}/settings/general`);
  }, [orgId, router]);

  return null;
}
