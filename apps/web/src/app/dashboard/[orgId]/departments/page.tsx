"use client";

import { useParams } from "next/navigation";
import { DepartmentsList } from "@/components/settings/departments/DepartmentsList";
import { CreateDepartmentDialog } from "@/components/settings/departments/CreateDepartmentDialog";

export default function DepartmentsPage() {
  const params = useParams();
  const orgId = params.orgId as string;

  return (
    <div className="space-y-6 @container">
      <div className="flex flex-col @[600px]:flex-row @[600px]:items-center @[600px]:justify-between gap-4">
        <div>
          <h1 className="text-2xl @[600px]:text-3xl font-bold tracking-tight">
            Departamentos
          </h1>
          <p className="text-sm text-muted-foreground">
            Organize os membros da sua equipe em departamentos
          </p>
        </div>
        <CreateDepartmentDialog organizationId={orgId} />
      </div>

      <DepartmentsList organizationId={orgId} />
    </div>
  );
}
