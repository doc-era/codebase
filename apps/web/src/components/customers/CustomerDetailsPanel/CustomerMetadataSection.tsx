"use client";

import { useMemo } from "react";
import Link from "next/link";
import { InlineError, Panel, PanelHeader } from "@/components/de";
import { labelClass, linkClass } from "../ui";
import { BaseSectionProps } from "./types";
import {
  useCustomerFieldsQuery,
  CustomerField,
} from "@/hooks/api/customers/use-customer-fields.query";
import { format } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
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
  const dateLocale = useDateFnsLocale();
  const { data: fieldsData, isError, refetch, isRefetching } = useCustomerFieldsQuery(orgId);

  const activeFields = useMemo(() => {
    if (!fieldsData?.data) return [];
    return fieldsData.data
      .filter((field) => field.isActive)
      .sort((a, b) => a.displayOrder - b.displayOrder);
  }, [fieldsData]);

  const renderFieldValue = (field: CustomerField, value: MetadataValue) => {
    if (value === null || value === undefined || value === "") {
      return <span className="text-de-ink-subtle">—</span>;
    }

    switch (field.type) {
      case "date":
        try {
          if (typeof value === "string" || typeof value === "number") {
            return format(new Date(value), "P", { locale: dateLocale });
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
    <Panel aria-label="Campos personalizados">
      <PanelHeader
        title="Campos personalizados"
        size="sm"
        actions={
          <Link href={`/dashboard/${orgId}/settings/catalogs#customer-fields`} className={`${linkClass} text-[13px] text-de-brand-ink`}>
            Configurar
          </Link>
        }
      />
      {isError ? (
        <div className="px-5 py-4">
          <InlineError onRetry={refetch} retrying={isRefetching}>
            Não foi possível carregar os campos personalizados.
          </InlineError>
        </div>
      ) : activeFields.length === 0 ? (
        <p className="m-0 px-5 py-4 text-[13px] text-de-ink-muted">
          Nenhum campo configurado. Crie campos para guardar outras informações sobre seus clientes.
        </p>
      ) : isEditing ? (
        <div className="flex flex-col gap-3 px-5 py-4 [&_[data-slot=input]]:border-de-border-strong [&_[data-slot=select-trigger]]:border-de-border-strong">
          {activeFields.map((field) => (
            <div key={field.id} className="flex flex-col gap-1.5">
              <span className={labelClass}>
                {field.name}
                {field.isRequired && <span className="text-de-danger"> *</span>}
              </span>
              <FieldInput field={field} value={formData[field.key]} onChange={(val) => onFormDataChange(field.key, val)} />
            </div>
          ))}
        </div>
      ) : (
        <dl className="m-0 grid grid-cols-[96px_minmax(0,1fr)] gap-x-3 gap-y-2.5 px-5 py-4 text-[13px]">
          {activeFields.map((field) => (
            <div key={field.id} className="contents">
              <dt className="break-words text-de-ink-muted">{field.name}</dt>
              <dd className="m-0 min-w-0 break-words">
                {renderFieldValue(field, customer.metadata?.[field.key] as MetadataValue)}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </Panel>
  );
}
