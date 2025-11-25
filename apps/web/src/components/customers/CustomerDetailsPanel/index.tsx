"use client";

import { useState, useEffect } from "react";
import { useCustomerQuery } from "@/hooks/api/customers/use-customer.query";
import { useUpdateCustomerMutation } from "@/hooks/api/customers/use-update-customer.mutation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { EmptyState } from "./EmptyState";
import { CustomerHeader } from "./CustomerHeader";
import { CustomerBasicInfoSection } from "./CustomerBasicInfoSection";
import { CustomerMetadataSection } from "./CustomerMetadataSection";
import { CustomerDocumentsSection } from "./CustomerDocumentsSection";
import { CustomerServiceFlowsSection } from "./CustomerServiceFlowsSection";
import { CustomerActivitySection } from "./CustomerActivitySection";
import { DeleteCustomerDialog } from "../DeleteCustomerDialog";

type MetadataValue = string | number | boolean | string[] | null | undefined;

const customerSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório"),
  email: z.string().email("Email inválido").optional().nullable(),
  phone: z.string().optional().nullable(),
  document: z.string().optional().nullable(),
  isActive: z.boolean(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

type CustomerFormData = z.infer<typeof customerSchema>;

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
  const [isEditing, setIsEditing] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const { data: customer, isLoading } = useCustomerQuery(
    orgId,
    customerId || "",
    !!customerId
  );

  const updateMutation = useUpdateCustomerMutation({
    organizationId: orgId,
    customerId: customerId || "",
  });

  const { handleSubmit, reset, watch, setValue } = useForm<CustomerFormData>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      name: "",
      email: null,
      phone: null,
      document: null,
      isActive: true,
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
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!customer) {
    return <EmptyState />;
  }

  const handleSave = () => {
    handleSubmit(onSubmit)();
  };

  return (
    <div className="space-y-6 p-4 @[600px]:p-6">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Header */}
        <div>
          <CustomerHeader
            customer={customer}
            orgId={orgId}
            isEditing={isEditing}
            onEdit={handleEdit}
            onSave={handleSave}
            onCancel={handleCancel}
            onDelete={() => setDeleteDialogOpen(true)}
            formData={{
              name: formData.name,
              isActive: formData.isActive,
            }}
            onFormDataChange={handleFormDataChange}
            isSaving={updateMutation.isPending}
          />
        </div>

        {/* Basic Info */}
        <CustomerBasicInfoSection
          customer={customer}
          orgId={orgId}
          isEditing={isEditing}
          formData={{
            email: formData.email,
            phone: formData.phone,
            document: formData.document,
          }}
          onFormDataChange={handleFormDataChange}
        />

        {/* Metadata */}
        <CustomerMetadataSection
          customer={customer}
          orgId={orgId}
          isEditing={isEditing}
          formData={(formData.metadata || {}) as Record<string, MetadataValue>}
          onFormDataChange={handleMetadataChange}
        />

        {/* Documents */}
        <CustomerDocumentsSection customer={customer} orgId={orgId} />

        {/* Service Flows */}
        <CustomerServiceFlowsSection customer={customer} orgId={orgId} />

        {/* Activity */}
        <CustomerActivitySection customer={customer} orgId={orgId} />
      </form>

      {/* Delete Dialog */}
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
