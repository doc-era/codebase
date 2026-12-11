"use client";

import { format } from "date-fns";
import { useTranslations } from "next-intl";
import { useDateFnsLocale } from "@/i18n/date-locale";
import Link from "next/link";
import { FolderOpen, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button, buttonClass } from "@/components/de";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { ActiveBadge, inputClass, PageHeader } from "../ui";
import { BaseSectionProps } from "./types";

interface CustomerHeaderProps extends BaseSectionProps {
  isEditing: boolean;
  onEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
  onDelete: () => void;
  formData: {
    name: string;
    isActive: boolean;
  };
  onFormDataChange: (data: { name?: string; isActive?: boolean }) => void;
  isSaving?: boolean;
}

export function CustomerHeader({
  customer,
  orgId,
  isEditing,
  onEdit,
  onSave,
  onCancel,
  onDelete,
  formData,
  onFormDataChange,
  isSaving = false,
}: CustomerHeaderProps) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();

  const since = format(new Date(customer.createdAt), "P", { locale: dateLocale });

  return (
    <PageHeader
      crumbs={[{ label: t("customers.list.title"), href: `/dashboard/${orgId}/customers` }, { label: customer.name }]}
      title={
        isEditing ? (
          <input
            aria-label={t("customers.detail.nameLabel")}
            value={formData.name}
            onChange={(e) => onFormDataChange({ name: e.target.value })}
            placeholder={t("customers.create.namePlaceholder")}
            className={`${inputClass} h-10 w-[min(420px,80vw)] text-lg`}
          />
        ) : (
          customer.name
        )
      }
      badge={
        isEditing ? (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-[var(--de-brand)]"
              checked={formData.isActive}
              onChange={(e) => onFormDataChange({ isActive: e.target.checked })}
            />
            {t("customers.detail.active")}
          </label>
        ) : (
          <ActiveBadge active={customer.isActive} />
        )
      }
      description={[customer.document, t("customers.detail.since", { date: since })].filter(Boolean).join(" · ")}
      actions={
        isEditing ? (
          <>
            <Button onClick={onCancel} disabled={isSaving}>
              {t("customers.detail.cancel")}
            </Button>
            <Button variant="primary" onClick={onSave} disabled={isSaving}>
              {isSaving ? t("customers.detail.saving") : t("customers.detail.save")}
            </Button>
          </>
        ) : (
          <>
            {customer.folderId && (
              <OrganizationPermissionGuard permission="documents.view">
                <Link
                  href={`/dashboard/${orgId}/documents?itemId=${customer.folderId}&itemType=folder`}
                  className={buttonClass()}
                >
                  <FolderOpen aria-hidden="true" />
                  {t("customers.detail.openFolder")}
                </Link>
              </OrganizationPermissionGuard>
            )}
            <OrganizationPermissionGuard permission="customers.update">
              <Button onClick={onEdit}>
                <Pencil aria-hidden="true" />
                {t("customers.detail.edit")}
              </Button>
            </OrganizationPermissionGuard>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" aria-label={t("customers.detail.moreActions")} className={buttonClass({ className: "w-9 px-0" })}>
                  <MoreHorizontal />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 font-de-sans">
                <OrganizationPermissionGuard permission="customers.delete">
                  <DropdownMenuItem onClick={onDelete} className="text-de-danger focus:text-de-danger">
                    <Trash2 className="mr-2 size-4" />
                    {t("customers.detail.delete")}
                  </DropdownMenuItem>
                </OrganizationPermissionGuard>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )
      }
    />
  );
}
