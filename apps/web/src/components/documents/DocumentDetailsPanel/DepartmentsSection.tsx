"use client";

import { User } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BaseSectionProps } from "./types";

export function DepartmentsSection({ selectedNode }: BaseSectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <User className="h-4 w-4" />
          Departamentos
        </CardTitle>
      </CardHeader>
      <CardContent>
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
      </CardContent>
    </Card>
  );
}

