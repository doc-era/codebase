"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { useCustomerFieldsQuery } from "@/hooks/api/customers/use-customer-fields.query";
import { PanelError, SkeletonLine } from "@/components/de";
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
  const t = useTranslations();
  const { data, isLoading, isError, refetch, isRefetching } = useCustomerFieldsQuery(organizationId);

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
      <div className="flex flex-col gap-3 p-4" aria-busy="true" aria-label={t("customers.fields.list.loadingAria")}>
        {[0, 1, 2].map((i) => (
          <SkeletonLine key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  if (isError && !data) {
    return <PanelError title={t("customers.fields.list.loadError")} onRetry={refetch} retrying={isRefetching} />;
  }

  if (filteredFields.length === 0) {
    return <EmptyState hasSearch={!!search.trim()} />;
  }

  return (
    <ul className="m-0 list-none p-0">
      {filteredFields.map((field) => (
        <CustomerFieldCard key={field.id} field={field} organizationId={organizationId} />
      ))}
    </ul>
  );
}
