"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";

export default function OldDepartmentsPage() {
  const params = useParams();
  const router = useRouter();

  useEffect(() => {
    router.replace(`/dashboard/${params.orgId}/departments`);
  }, [params.orgId, router]);

  return null;
}
