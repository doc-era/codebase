import type { MessageKey } from "@doc-era/i18n";

export type FieldTypeValue = "text" | "number" | "date" | "boolean" | "select" | "multi_select";

/** Option order of the type picker; labels come from `fieldTypeOptionLabels`. */
export const fieldTypeValues: FieldTypeValue[] = [
  "text",
  "number",
  "date",
  "boolean",
  "select",
  "multi_select",
];

/** Short labels (list rows). */
export const fieldTypeLabels: Record<FieldTypeValue, MessageKey> = {
  text: "customers.fields.types.text",
  number: "customers.fields.types.number",
  date: "customers.fields.types.date",
  boolean: "customers.fields.types.boolean",
  select: "customers.fields.types.select",
  multi_select: "customers.fields.types.multi_select",
};

/** Labels of the type picker in the create/edit dialogs. */
export const fieldTypeOptionLabels: Record<FieldTypeValue, MessageKey> = {
  text: "customers.fields.typeOptions.text",
  number: "customers.fields.typeOptions.number",
  date: "customers.fields.typeOptions.date",
  boolean: "customers.fields.typeOptions.boolean",
  select: "customers.fields.typeOptions.select",
  multi_select: "customers.fields.typeOptions.multi_select",
};
