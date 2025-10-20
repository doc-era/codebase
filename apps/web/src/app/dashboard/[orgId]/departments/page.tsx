"use client";

import { useParams } from "next/navigation";
import { DepartmentsList } from "@/components/settings/departments/DepartmentsList";
import { CreateDepartmentDialog } from "@/components/settings/departments/CreateDepartmentDialog";

export default function DepartmentsPage() {
  const params = useParams();
  const orgId = params.orgId as string;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Departamentos</h1>
          <p className="text-muted-foreground">
            Organize os membros da sua equipe em departamentos
          </p>
        </div>
        <CreateDepartmentDialog organizationId={orgId} />
      </div>

      <DepartmentsList organizationId={orgId} />
    </div>
  );
}
