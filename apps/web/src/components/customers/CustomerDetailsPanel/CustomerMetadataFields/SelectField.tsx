"use client";

import { useTranslations } from "next-intl";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CustomerField } from "@/hooks/api/customers/use-customer-fields.query";

type MetadataValue = string | number | boolean | string[] | null | undefined;

interface SelectFieldProps {
  field: CustomerField;
  value: MetadataValue;
  onChange: (value: string) => void;
}

export function SelectField({ field, value, onChange }: SelectFieldProps) {
  const t = useTranslations();
  return (
    <Select
      value={typeof value === "string" ? value : ""}
      onValueChange={onChange}
    >
      <SelectTrigger className="w-full">
        <SelectValue placeholder={t("customers.metadata.select", { name: field.name })} />
      </SelectTrigger>
      <SelectContent>
        {field.options?.map((option: string) => (
          <SelectItem key={option} value={option}>
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

