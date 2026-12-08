"use client";

import { useState } from "react";
import { Badge } from "@/components/de";
import { iconButtonClass } from "@/components/customers/ui";
import { Pencil, Trash2 } from "lucide-react";
import { CustomerField } from "@/hooks/api/customers/use-customer-fields.query";
import { EditCustomerFieldDialog } from "./EditCustomerFieldDialog";
import { DeleteCustomerFieldDialog } from "./DeleteCustomerFieldDialog";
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
  select: "Seleção única",
  multi_select: "Seleção múltipla",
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
      <li className="flex flex-wrap items-center gap-3 border-t border-de-border px-4 py-3 first:border-t-0">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium break-words">{field.name}</span>
            {field.isRequired && (
              <Badge tone="info" dot={false}>
                Obrigatório
              </Badge>
            )}
            {!field.isActive && <Badge>Inativo</Badge>}
          </div>
          <p className="m-0 text-xs leading-4 text-de-ink-subtle">
            {typeLabels[field.type] || field.type} · <span className="font-de-mono">{field.key}</span>
            {field.options && field.options.length > 0 && ` · ${field.options.join(", ")}`}
          </p>
        </div>
        <OrganizationPermissionGuard permission="customers.manage_fields">
          <button type="button" aria-label={`Editar ${field.name}`} className={iconButtonClass} onClick={() => setEditingField(field)}>
            <Pencil />
          </button>
          <button type="button" aria-label={`Excluir ${field.name}`} className={iconButtonClass} onClick={() => setDeletingField(field)}>
            <Trash2 />
          </button>
        </OrganizationPermissionGuard>
      </li>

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
