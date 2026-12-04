"use client";

import { use } from "react";
import { DepartmentsList } from "@/components/settings/departments/DepartmentsList";

type Props = {
  params: Promise<{ orgId: string }>;
};

export default function DepartmentsPage({ params }: Props) {
  const { orgId } = use(params);
  return <DepartmentsList organizationId={orgId} />;
}
