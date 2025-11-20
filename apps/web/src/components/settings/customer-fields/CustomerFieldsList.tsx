"use client";

import { useMemo } from "react";
import { useCustomerFieldsQuery } from "@/hooks/api/customers/use-customer-fields.query";
import { Skeleton } from "@/components/ui/skeleton";
import { CustomerFieldCard } from "./CustomerFieldCard";
import { EmptyState } from "./EmptyState";

interface CustomerFieldsListProps {
  organizationId: string;
  search: string;
}

export function CustomerFieldsList({
  organizationId,
  search,
}: CustomerFieldsListProps) {
  const { data, isLoading } = useCustomerFieldsQuery(organizationId);

  const filteredFields = useMemo(() => {
    if (!data?.data) return [];

    const fields = data.data;
    if (!search.trim()) return fields;

    const searchLower = search.toLowerCase();
    return fields.filter(
      (field) =>
        field.name.toLowerCase().includes(searchLower) ||
        field.key.toLowerCase().includes(searchLower) ||
        field.type.toLowerCase().includes(searchLower)
    );
  }, [data, search]);

  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (filteredFields.length === 0) {
    return <EmptyState hasSearch={!!search.trim()} />;
  }

  return (
    <div className="space-y-3">
      {filteredFields?.map((field) => (
        <CustomerFieldCard
          key={field.id}
          field={field}
          organizationId={organizationId}
        />
      ))}
    </div>
  );
}
