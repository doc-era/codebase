"use client";

import { Input } from "@/components/ui/input";
import { CustomerField } from "@/hooks/api/customers/use-customer-fields.query";

type MetadataValue = string | number | boolean | string[] | null | undefined;

interface NumberFieldProps {
  field: CustomerField;
  value: MetadataValue;
  onChange: (value: number | null) => void;
}

export function NumberField({ field, value, onChange }: NumberFieldProps) {
  return (
    <Input
      type="number"
      value={
        typeof value === "number"
          ? value
          : typeof value === "string"
            ? value
            : ""
      }
      onChange={(e) =>
        onChange(e.target.value ? Number(e.target.value) : null)
      }
      placeholder={field.name}
    />
  );
}

