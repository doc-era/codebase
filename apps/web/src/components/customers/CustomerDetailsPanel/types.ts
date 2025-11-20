import { Customer } from "@/hooks/api/customers/use-customers-list.query";

export interface BaseSectionProps {
  customer: Customer;
  orgId: string;
  isEditing?: boolean;
}

