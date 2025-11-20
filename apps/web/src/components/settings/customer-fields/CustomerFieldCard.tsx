"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Pencil, Trash2, GripVertical } from "lucide-react";
import { CustomerField } from "@/hooks/api/customers/use-customer-fields.query";
import { EditCustomerFieldDialog } from "./EditCustomerFieldDialog";
import { DeleteCustomerFieldDialog } from "./DeleteCustomerFieldDialog";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";

interface CustomerFieldCardProps {
  field: CustomerField;
  organizationId: string;
}

const typeLabels: Record<string, string> = {
  text: "Texto",
  number: "Número",
  date: "Data",
  boolean: "Sim/Não",
  select: "Seleção Única",
  multi_select: "Seleção Múltipla",
};

export function CustomerFieldCard({
  field,
  organizationId,
}: CustomerFieldCardProps) {
  const [editingField, setEditingField] = useState<CustomerField | null>(null);
  const [deletingField, setDeletingField] = useState<CustomerField | null>(
    null
  );

  return (
    <>
      <Card className="hover:shadow-md transition-shadow">
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2">
                <GripVertical className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <h4 className="font-medium truncate">{field.name}</h4>
                {!field.isActive && <Badge variant="secondary">Inativo</Badge>}
                {field.isRequired && (
                  <Badge variant="outline">Obrigatório</Badge>
                )}
              </div>
              <div className="space-y-1 text-sm text-muted-foreground">
                <p>
                  <span className="font-medium">Chave:</span> {field.key}
                </p>
                <p>
                  <span className="font-medium">Tipo:</span>{" "}
                  {typeLabels[field.type] || field.type}
                </p>
                {field.options && field.options.length > 0 && (
                  <p>
                    <span className="font-medium">Opções:</span>{" "}
                    {field.options.join(", ")}
                  </p>
                )}
                <p className="text-xs">
                  Criado em{" "}
                  {format(new Date(field.createdAt), "dd MMM yyyy", {
                    locale: ptBR,
                  })}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <OrganizationPermissionGuard permission="customers.manage_fields">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setEditingField(field)}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setDeletingField(field)}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </OrganizationPermissionGuard>
            </div>
          </div>
        </CardContent>
      </Card>

      {editingField && (
        <EditCustomerFieldDialog
          field={editingField}
          organizationId={organizationId}
          open={!!editingField}
          onOpenChange={(open) => !open && setEditingField(null)}
        />
      )}

      {deletingField && (
        <DeleteCustomerFieldDialog
          field={deletingField}
          organizationId={organizationId}
          open={!!deletingField}
          onOpenChange={(open) => !open && setDeletingField(null)}
        />
      )}
    </>
  );
}
