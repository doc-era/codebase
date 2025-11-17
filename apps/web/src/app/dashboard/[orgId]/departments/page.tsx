"use client";

import { DepartmentsList } from "@/components/settings/departments/DepartmentsList";
import { CreateDepartmentDialog } from "@/components/settings/departments/CreateDepartmentDialog";
import { use } from "react";

type Props = {
  params: Promise<{ orgId: string }>;
};
export default function DepartmentsPage({ params }: Props) {
  const { orgId } = use(params);

  return (
    <div className="space-y-6 @container min-w-0 overflow-x-hidden p-4 @[600px]:p-6">
      {/* Header */}
      <div className="relative overflow-hidden rounded-lg border bg-gradient-to-br from-card via-card to-muted/20 p-4 sm:p-6 shadow-sm">
        {/* Gradiente sutil de fundo */}
        <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5 opacity-50" />
        
        <div className="relative flex flex-col @[600px]:flex-row @[600px]:items-center @[600px]:justify-between gap-4 sm:gap-6">
          <div className="flex-1 min-w-0 space-y-1 sm:space-y-2">
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight">
              <span className="bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text text-transparent">
                Departamentos
              </span>
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Organize os membros da sua equipe em departamentos
            </p>
          </div>
          <CreateDepartmentDialog organizationId={orgId} />
        </div>
      </div>

      <DepartmentsList organizationId={orgId} />
    </div>
  );
}
