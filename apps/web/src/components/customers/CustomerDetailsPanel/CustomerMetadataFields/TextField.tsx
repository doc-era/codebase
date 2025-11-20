"use client";

import { Input } from "@/components/ui/input";
import { CustomerField } from "@/hooks/api/customers/use-customer-fields.query";

type MetadataValue = string | number | boolean | string[] | null | undefined;

interface TextFieldProps {
  field: CustomerField;
  value: MetadataValue;
  onChange: (value: string) => void;
}

export function TextField({ field, value, onChange }: TextFieldProps) {
  return (
    <Input
      value={typeof value === "string" ? value : ""}
      onChange={(e) => onChange(e.target.value)}
      placeholder={field.name}
    />
  );
}

