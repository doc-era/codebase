"use client";

import { formatDistanceToNow } from "date-fns";
import { useTranslations } from "next-intl";
import type { Locale } from "@doc-era/i18n";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { LanguageSelect, languageLabels } from "@/components/i18n/LanguageSelect";
import { Callout, Panel, PanelHeader } from "@/components/de";
import { useCustomerSettingsQuery } from "@/hooks/api/customers/use-customer-settings.query";
import { useCustomerPortalAccess } from "@/hooks/api/customers/use-customer-portal-access.query";
import { inputClass } from "../ui";
import { BaseSectionProps } from "./types";

interface CustomerBasicInfoSectionProps extends BaseSectionProps {
  isEditing: boolean;
  formData: {
    email: string | null | undefined;
    phone: string | null | undefined;
    document: string | null | undefined;
    language: Locale | null | undefined;
  };
  onFormDataChange: (data: {
    email?: string | null;
    phone?: string | null;
    document?: string | null;
    language?: Locale | null;
  }) => void;
}

export function CustomerBasicInfoSection({
  customer,
  orgId,
  isEditing,
  formData,
  onFormDataChange,
}: CustomerBasicInfoSectionProps) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  // Only looked up while editing: the client signs in to the portal with this CPF/CNPJ.
  const { data: settings } = useCustomerSettingsQuery(orgId);
  const { data: portalAccess } = useCustomerPortalAccess(
    orgId,
    customer.id,
    isEditing && !!settings?.portalEnabled
  );
  const documentLoginWarning = isEditing && portalAccess?.status === "active";

  const fields = [
    {
      key: "email" as const,
      label: t("customers.basicInfo.email"),
      type: "email",
      placeholder: t("customers.basicInfo.emailPlaceholder"),
    },
    {
      key: "phone" as const,
      label: t("customers.basicInfo.phone"),
      type: "tel",
      placeholder: t("customers.basicInfo.phonePlaceholder"),
    },
    {
      key: "document" as const,
      label: t("customers.basicInfo.document"),
      type: "text",
      placeholder: t("customers.basicInfo.documentPlaceholder"),
    },
  ];

  return (
    <Panel aria-label={t("customers.basicInfo.title")}>
      <PanelHeader title={t("customers.basicInfo.title")} size="sm" />
      <dl className="m-0 grid grid-cols-[96px_minmax(0,1fr)] items-center gap-x-3 gap-y-2.5 px-5 py-4 text-[13px]">
        {fields.map((field) => (
          <div key={field.key} className="contents">
            <dt className="text-de-ink-muted">
              <label htmlFor={`customer-${field.key}`}>{field.label}</label>
            </dt>
            <dd className="m-0 min-w-0 break-words">
              {isEditing ? (
                <input
                  id={`customer-${field.key}`}
                  type={field.type}
                  value={formData[field.key] || ""}
                  onChange={(e) => onFormDataChange({ [field.key]: e.target.value || null })}
                  placeholder={field.placeholder}
                  className={`${inputClass} h-8 text-[13px]`}
                />
              ) : (
                customer[field.key] || <span className="text-de-ink-subtle">—</span>
              )}
            </dd>
          </div>
        ))}
        {documentLoginWarning && (
          <Callout tone="warning" className="col-span-2">
            {t("customers.basicInfo.portalLoginWarning")}
          </Callout>
        )}
        <dt className="text-de-ink-muted">
          <label htmlFor="customer-language">{t("settings.customer.language")}</label>
        </dt>
        <dd className="m-0 min-w-0">
          {isEditing ? (
            <LanguageSelect
              id="customer-language"
              value={formData.language ?? null}
              onChange={(language: Locale | null) => onFormDataChange({ language })}
              defaultOptionLabel={t("settings.customer.languageDefault")}
              className={`${inputClass} h-8 text-[13px]`}
            />
          ) : customer.language ? (
            t(languageLabels[customer.language])
          ) : (
            <span className="text-de-ink-subtle">{t("settings.customer.languageDefault")}</span>
          )}
        </dd>
        <dt className="text-de-ink-muted">{t("customers.basicInfo.updated")}</dt>
        <dd className="m-0">{formatDistanceToNow(new Date(customer.updatedAt), { addSuffix: true, locale: dateLocale })}</dd>
      </dl>
    </Panel>
  );
}
