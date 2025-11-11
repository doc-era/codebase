"use client";

import { useState } from "react";
import { User } from "lucide-react";
import { CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { AssignDepartmentsDialog } from "../departments";
import { BaseSectionProps } from "./types";
import { CollapsibleCard } from "../../ui/CollapsibleCard";

interface DepartmentsSectionProps extends BaseSectionProps {
  orgId: string;
}

export function DepartmentsSection({
  selectedNode,
  orgId,
}: DepartmentsSectionProps) {
  const [assignDepartmentsOpen, setAssignDepartmentsOpen] = useState(false);

  return (
    <>
      <CollapsibleCard
        id="departments"
        header={
          <div className="flex items-center justify-between w-full">
            <CardTitle className="text-base flex items-center gap-2">
              <User className="h-4 w-4" />
              Departamentos
            </CardTitle>
            <OrganizationPermissionGuard permission="documents.edit">
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  setAssignDepartmentsOpen(true);
                }}
              >
                Gerenciar Departamentos
              </Button>
            </OrganizationPermissionGuard>
          </div>
        }
      >
        {selectedNode.departments.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {selectedNode.departments.map((dept) => (
              <Badge key={dept.id} variant="secondary">
                {dept.name}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Todos os membros da organização
          </p>
        )}
      </CollapsibleCard>

      <AssignDepartmentsDialog
        open={assignDepartmentsOpen}
        onOpenChange={setAssignDepartmentsOpen}
        organizationId={orgId}
        documentId={selectedNode.id}
        documentName={selectedNode.name}
        currentDepartmentIds={selectedNode.departments.map((d) => d.id)}
      />
    </>
  );
}
