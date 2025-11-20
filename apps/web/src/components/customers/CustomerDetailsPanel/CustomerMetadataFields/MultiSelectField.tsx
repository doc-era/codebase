"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { CustomerField } from "@/hooks/api/customers/use-customer-fields.query";

type MetadataValue = string | number | boolean | string[] | null | undefined;

interface MultiSelectFieldProps {
  field: CustomerField;
  value: MetadataValue;
  onChange: (value: string[]) => void;
}

export function MultiSelectField({
  field,
  value,
  onChange,
}: MultiSelectFieldProps) {
  const selectedValues = Array.isArray(value) ? value : [];

  return (
    <div className="space-y-2">
      {field.options?.map((option: string) => {
        const isChecked = selectedValues.includes(option);
        return (
          <div key={option} className="flex items-center gap-2">
            <Checkbox
              id={`${field.name}-${option}`}
              checked={isChecked}
              onCheckedChange={(checked) => {
                const newValues = checked
                  ? [...selectedValues, option]
                  : selectedValues.filter((v) => v !== option);
                onChange(newValues);
              }}
            />
            <Label htmlFor={`${field.name}-${option}`}>{option}</Label>
          </div>
        );
      })}
    </div>
  );
}

