"use client";

import { useRouter } from "next/navigation";
import { use, useEffect } from "react";

type Props = {
  params: Promise<{ orgId: string }>;
};

export default function OldDepartmentsPage({ params }: Props) {
  const { orgId } = use(params);
  const router = useRouter();

  useEffect(() => {
    router.replace(`/dashboard/${orgId}/departments`);
  }, [orgId, router]);

  return null;
}
