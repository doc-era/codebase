"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { CustomerField } from "@/hooks/api/customers/use-customer-fields.query";

type MetadataValue = string | number | boolean | string[] | null | undefined;

interface BooleanFieldProps {
  field: CustomerField;
  value: MetadataValue;
  onChange: (value: boolean) => void;
}

export function BooleanField({ field, value, onChange }: BooleanFieldProps) {
  return (
    <div className="flex items-center gap-2">
      <Checkbox
        id={field.name}
        checked={typeof value === "boolean" ? value : false}
        onCheckedChange={(checked) => onChange(!!checked)}
      />
      <Label htmlFor={field.name}>{field.name}</Label>
    </div>
  );
}

