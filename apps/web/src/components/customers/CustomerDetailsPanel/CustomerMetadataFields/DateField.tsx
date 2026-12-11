"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { DatePicker } from "@/components/ui/date-picker";
import { CustomerField } from "@/hooks/api/customers/use-customer-fields.query";
import { parseDate, formatDateToString } from "@/lib/baseUtils";

type MetadataValue = string | number | boolean | string[] | null | undefined;

interface DateFieldProps {
  field: CustomerField;
  value: MetadataValue;
  onChange: (value: string | null) => void;
}

/**
 * Converte ISO string para YYYY-MM-DD
 */
function isoToDateString(isoString: string | number): string {
  try {
    const date = new Date(isoString);
    return formatDateToString(date);
  } catch {
    return "";
  }
}

/**
 * Converte YYYY-MM-DD para ISO string
 */
function dateStringToIso(dateString: string): string {
  try {
    const date = parseDate(dateString);
    return date.toISOString();
  } catch {
    return "";
  }
}

export function DateField({ field, value, onChange }: DateFieldProps) {
  const t = useTranslations();
  // Converte o valor (ISO string ou number timestamp) para YYYY-MM-DD
  const dateString = React.useMemo(() => {
    if (!value) return undefined;
    if (typeof value === "string") {
      // Se já é YYYY-MM-DD, retorna direto
      if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return value;
      }
      // Se é ISO string, converte
      return isoToDateString(value);
    }
    if (typeof value === "number") {
      return isoToDateString(value);
    }
    return undefined;
  }, [value]);

  const handleChange = (newDateString: string) => {
    if (!newDateString) {
      onChange(null);
      return;
    }
    // Converte YYYY-MM-DD para ISO string
    const isoString = dateStringToIso(newDateString);
    onChange(isoString);
  };

  return (
    <DatePicker
      value={dateString}
      onChange={handleChange}
      placeholder={t("customers.metadata.select", { name: field.name.toLowerCase() })}
      className="w-full max-w-md"
    />
  );
}
