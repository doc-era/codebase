"use client";

import { useMemo } from "react";
import { Tag } from "lucide-react";
import { CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { BaseSectionProps } from "./types";
import { CollapsibleCard } from "../../ui/CollapsibleCard";
import {
  useCustomerFieldsQuery,
  CustomerField,
} from "@/hooks/api/customers/use-customer-fields.query";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { FieldInput } from "./CustomerMetadataFields/FieldInput";

type MetadataValue = string | number | boolean | string[] | null | undefined;

interface CustomerMetadataSectionProps extends BaseSectionProps {
  isEditing: boolean;
  formData: Record<string, MetadataValue>;
  onFormDataChange: (fieldName: string, value: MetadataValue) => void;
}

export function CustomerMetadataSection({
  customer,
  orgId,
  isEditing,
  formData,
  onFormDataChange,
}: CustomerMetadataSectionProps) {
  const { data: fieldsData } = useCustomerFieldsQuery(orgId);

  const activeFields = useMemo(() => {
    if (!fieldsData?.data) return [];
    return fieldsData.data
      .filter((field) => field.isActive)
      .sort((a, b) => a.displayOrder - b.displayOrder);
  }, [fieldsData]);

  const renderFieldValue = (field: CustomerField, value: MetadataValue) => {
    if (value === null || value === undefined || value === "") {
      return <span className="text-muted-foreground/50">—</span>;
    }

    switch (field.type) {
      case "date":
        try {
          if (typeof value === "string" || typeof value === "number") {
            return format(new Date(value), "dd/MM/yyyy", { locale: ptBR });
          }
          return String(value);
        } catch {
          return String(value);
        }
      case "boolean":
        return value ? "Sim" : "Não";
      case "select":
      case "multi_select":
        return Array.isArray(value) ? value.join(", ") : value;
      case "number":
        return value.toLocaleString("pt-BR");
      default:
        return String(value);
    }
  };

  return (
    <CollapsibleCard
      id="customer-metadata"
      header={
        <CardTitle className="text-base flex items-center gap-2">
          <Tag className="h-4 w-4" />
          Campos Personalizados
        </CardTitle>
      }
    >
      {activeFields.length === 0 ? (
        <div className="py-8 text-center">
          <p className="text-sm text-muted-foreground">
            Nenhum campo personalizado configurado.{" "}
            <a
              href={`/dashboard/${orgId}/settings/customer-fields`}
              className="text-primary hover:underline font-medium"
            >
              Configure campos personalizados
            </a>{" "}
            nas configurações da organização para adicionar informações extras
            aos clientes.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {activeFields.map((field) => {
            const value: MetadataValue = isEditing
              ? formData[field.key]
              : (customer.metadata[field.key] as MetadataValue);

            return (
              <div key={field.id} className="space-y-2">
                <Label className="text-sm font-medium">
                  {field.name}
                  {field.isRequired && (
                    <span className="text-destructive ml-1">*</span>
                  )}
                </Label>
                {isEditing ? (
                  <div className="max-w-md">
                    <FieldInput
                      field={field}
                      value={value}
                      onChange={(val) => onFormDataChange(field.key, val)}
                    />
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {renderFieldValue(field, value)}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </CollapsibleCard>
  );
}
