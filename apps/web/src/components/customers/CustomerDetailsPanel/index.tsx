"use client";

import { useState, useEffect, useMemo } from "react";
import { useTranslations } from "next-intl";
import { useCustomerQuery } from "@/hooks/api/customers/use-customer.query";
import { useUpdateCustomerMutation } from "@/hooks/api/customers/use-update-customer.mutation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import type { Locale } from "@doc-era/i18n";
import { isSupportedLocale } from "@/components/i18n/LanguageSelect";
import { EmptyState } from "./EmptyState";
import { CustomerHeader } from "./CustomerHeader";
import { CustomerBasicInfoSection } from "./CustomerBasicInfoSection";
import { CustomerPortalAccessSection } from "./CustomerPortalAccessSection";
import { CustomerMetadataSection } from "./CustomerMetadataSection";
import { CustomerDocumentsSection } from "./CustomerDocumentsSection";
import { CustomerDocumentRequestsSection } from "./CustomerDocumentRequestsSection";
import { CustomerTasksSection } from "./CustomerTasksSection";
import { CustomerServiceFlowsSection } from "./CustomerServiceFlowsSection";
import { useCustomerSettingsQuery } from "@/hooks/api/customers/use-customer-settings.query";
import { DeleteCustomerDialog } from "../DeleteCustomerDialog";
import { Panel, PanelError, SkeletonLine } from "@/components/de";
import type { Translate } from "@/i18n/translate";

type MetadataValue = string | number | boolean | string[] | null | undefined;

const customerSchema = (t: Translate) =>
  z.object({
    name: z.string().min(1, t("customers.validation.nameRequired")),
    email: z.string().email(t("customers.validation.emailInvalid")).optional().nullable(),
    phone: z.string().optional().nullable(),
    document: z.string().optional().nullable(),
    isActive: z.boolean(),
    language: z.custom<Locale>(isSupportedLocale).nullable(),
    metadata: z.record(z.string(), z.unknown()).optional(),
  });

type CustomerFormData = z.infer<ReturnType<typeof customerSchema>>;

interface CustomerDetailsPanelProps {
  customerId: string | null;
  orgId: string;
  onDelete?: () => void;
}

export function CustomerDetailsPanel({
  customerId,
  orgId,
  onDelete,
}: CustomerDetailsPanelProps) {
  const t = useTranslations();
  const schema = useMemo(() => customerSchema(t), [t]);
  const [isEditing, setIsEditing] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const { data: customerSettings } = useCustomerSettingsQuery(orgId);

  const { data: customer, isLoading, isError, refetch, isRefetching } = useCustomerQuery(
    orgId,
    customerId || "",
    !!customerId
  );

  const updateMutation = useUpdateCustomerMutation({
    organizationId: orgId,
    customerId: customerId || "",
  });

  const { handleSubmit, reset, watch, setValue } = useForm<CustomerFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      email: null,
      phone: null,
      document: null,
      isActive: true,
      language: null,
      metadata: {},
    },
  });

  const formData = watch();

  // Initialize form when customer data loads
  useEffect(() => {
    if (customer) {
      reset({
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        document: customer.document,
        isActive: customer.isActive,
        language: customer.language ?? null,
        metadata: customer.metadata || {},
      });
    }
  }, [customer, reset]);

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleCancel = () => {
    if (customer) {
      reset({
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        document: customer.document,
        isActive: customer.isActive,
        language: customer.language ?? null,
        metadata: customer.metadata || {},
      });
    }
    setIsEditing(false);
  };

  const onSubmit = (data: CustomerFormData) => {
    if (!customerId) return;

    updateMutation.mutate(
      {
        name: data.name,
        email: data.email,
        phone: data.phone,
        document: data.document,
        isActive: data.isActive,
        // Only when changed: an API without the column rejects unknown fields.
        // Clearing an existing language still sends `null`.
        ...(data.language !== (customer?.language ?? null) ? { language: data.language } : {}),
        metadata: data.metadata,
      },
      {
        onSuccess: () => {
          setIsEditing(false);
        },
      }
    );
  };

  const handleFormDataChange = (
    updates:
      | { name?: string; isActive?: boolean }
      | {
          email?: string | null;
          phone?: string | null;
          document?: string | null;
          language?: Locale | null;
        }
      | { [key: string]: unknown }
  ) => {
    Object.entries(updates).forEach(([key, value]) => {
      setValue(key as keyof CustomerFormData, value as never);
    });
  };

  const handleMetadataChange = (fieldName: string, value: unknown) => {
    const currentMetadata = formData.metadata || {};
    setValue("metadata", {
      ...currentMetadata,
      [fieldName]: value,
    });
  };

  if (!customerId) {
    return <EmptyState />;
  }

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label={t("customers.detail.loadingAria")}>
        <SkeletonLine className="h-16 w-full" />
        <SkeletonLine className="h-64 w-full" />
      </div>
    );
  }

  if (isError && !customer) {
    return (
      <Panel>
        <PanelError title={t("customers.detail.loadError")} onRetry={refetch} retrying={isRefetching} />
      </Panel>
    );
  }

  if (!customer) {
    return <EmptyState />;
  }

  const handleSave = () => {
    handleSubmit(onSubmit)();
  };

  return (
    <div
      className="flex flex-col gap-5 font-de-sans text-sm text-de-ink"
      onKeyDown={(e) => {
        // Enter in one of the client's own fields saves, as a form would
        if (isEditing && e.key === "Enter" && (e.target as HTMLElement).matches("input:not([type=checkbox])")) {
          e.preventDefault();
          handleSave();
        }
      }}
    >
      <CustomerHeader
        customer={customer}
        orgId={orgId}
        isEditing={isEditing}
        onEdit={handleEdit}
        onSave={handleSave}
        onCancel={handleCancel}
        onDelete={() => setDeleteDialogOpen(true)}
        formData={{ name: formData.name, isActive: formData.isActive }}
        onFormDataChange={handleFormDataChange}
        isSaving={updateMutation.isPending}
      />

      {/* Services and documents on the left; contact and custom fields on the right.
          Not a <form>: the panels hold their own buttons and dialogs. */}
      <div className="flex flex-wrap items-start gap-4">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
          <CustomerServiceFlowsSection customer={customer} orgId={orgId} />
          <CustomerDocumentsSection customer={customer} orgId={orgId} />
          {customerSettings?.portalEnabled && <CustomerDocumentRequestsSection customer={customer} orgId={orgId} />}
          {customerSettings?.portalEnabled && <CustomerTasksSection customer={customer} orgId={orgId} />}
        </div>
        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4 lg:max-w-[360px]">
          <CustomerBasicInfoSection
            customer={customer}
            orgId={orgId}
            isEditing={isEditing}
            formData={{
              email: formData.email,
              phone: formData.phone,
              document: formData.document,
              language: formData.language,
            }}
            onFormDataChange={handleFormDataChange}
          />
          {customerSettings?.portalEnabled && <CustomerPortalAccessSection customer={customer} orgId={orgId} />}
          <CustomerMetadataSection
            customer={customer}
            orgId={orgId}
            isEditing={isEditing}
            formData={(formData.metadata || {}) as Record<string, MetadataValue>}
            onFormDataChange={handleMetadataChange}
          />
        </aside>
      </div>

      <DeleteCustomerDialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={() => {
          setDeleteDialogOpen(false);
          onDelete?.();
        }}
        customerName={customer.name}
        isLoading={false}
      />
    </div>
  );
}
