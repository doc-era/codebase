"use client";

import { CustomerField } from "@/hooks/api/customers/use-customer-fields.query";
import { TextField } from "./TextField";
import { NumberField } from "./NumberField";
import { DateField } from "./DateField";
import { BooleanField } from "./BooleanField";
import { SelectField } from "./SelectField";
import { MultiSelectField } from "./MultiSelectField";

type MetadataValue = string | number | boolean | string[] | null | undefined;

interface FieldInputProps {
  field: CustomerField;
  value: MetadataValue;
  onChange: (value: MetadataValue) => void;
}

export function FieldInput({ field, value, onChange }: FieldInputProps) {
  switch (field.type) {
    case "text":
      return (
        <TextField
          field={field}
          value={value}
          onChange={(val) => onChange(val)}
        />
      );
    case "number":
      return (
        <NumberField
          field={field}
          value={value}
          onChange={(val) => onChange(val)}
        />
      );
    case "date":
      return (
        <DateField
          field={field}
          value={value}
          onChange={(val) => onChange(val)}
        />
      );
    case "boolean":
      return (
        <BooleanField
          field={field}
          value={value}
          onChange={(val) => onChange(val)}
        />
      );
    case "select":
      return (
        <SelectField
          field={field}
          value={value}
          onChange={(val) => onChange(val)}
        />
      );
    case "multi_select":
      return (
        <MultiSelectField
          field={field}
          value={value}
          onChange={(val) => onChange(val)}
        />
      );
    default:
      return (
        <TextField
          field={field}
          value={value}
          onChange={(val) => onChange(val)}
        />
      );
  }
}

