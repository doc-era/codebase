"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/de";
import { iconButtonClass } from "@/components/customers/ui";
import { Pencil, Trash2 } from "lucide-react";
import { CustomerField } from "@/hooks/api/customers/use-customer-fields.query";
import { EditCustomerFieldDialog } from "./EditCustomerFieldDialog";
import { DeleteCustomerFieldDialog } from "./DeleteCustomerFieldDialog";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { fieldTypeLabels, type FieldTypeValue } from "./field-types";

interface CustomerFieldCardProps {
  field: CustomerField;
  organizationId: string;
}

export function CustomerFieldCard({
  field,
  organizationId,
}: CustomerFieldCardProps) {
  const t = useTranslations();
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
                {t("customers.fields.card.required")}
              </Badge>
            )}
            {!field.isActive && <Badge>{t("customers.fields.card.inactive")}</Badge>}
          </div>
          <p className="m-0 text-xs leading-4 text-de-ink-subtle">
            {fieldTypeLabels[field.type as FieldTypeValue] ? t(fieldTypeLabels[field.type as FieldTypeValue]) : field.type} · <span className="font-de-mono">{field.key}</span>
            {field.options && field.options.length > 0 && ` · ${field.options.join(", ")}`}
          </p>
        </div>
        <OrganizationPermissionGuard permission="customers.manage_fields">
          <button type="button" aria-label={t("customers.fields.card.edit", { name: field.name })} className={iconButtonClass} onClick={() => setEditingField(field)}>
            <Pencil />
          </button>
          <button type="button" aria-label={t("customers.fields.card.delete", { name: field.name })} className={iconButtonClass} onClick={() => setDeletingField(field)}>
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
