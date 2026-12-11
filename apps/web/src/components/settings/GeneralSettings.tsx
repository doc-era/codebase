"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Check, Copy, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { Locale } from "@doc-era/i18n";
import { Button, Panel } from "@/components/de";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useUpdateOrganizationMutation } from "@/hooks/api/organizations/use-update-organization.mutation";
import { isValidDocument, maskDocument, formatDocument } from "@/lib/validators/document";
import { PortalAddressSettings } from "./PortalAddressSettings";
import { useOrganizationProducts } from "@/hooks/use-product";
import { FieldError, FormRow, SettingsHeader, deInputClass } from "./SettingsSection";
import { LanguageSelect, isSupportedLocale } from "@/components/i18n/LanguageSelect";
import type { Translate } from "@/i18n/translate";

/** Organization defaults (same as the API's column defaults). */
const DEFAULT_LANGUAGE: Locale = "pt-BR";
const DEFAULT_TIMEZONE = "America/Sao_Paulo";
const CUSTOMER_PRODUCT = "customer-management";

const createSchema = (t: Translate) =>
  z.object({
    name: z.string().min(2, t("org.general.nameMin")).max(100, t("org.general.nameMax")),
    legalName: z.string().max(200, t("org.general.legalNameMax")).optional().or(z.literal("")),
    document: z
      .string()
      .refine((val) => !val || isValidDocument(val), { message: t("org.general.documentInvalid") })
      .optional()
      .or(z.literal("")),
    defaultLanguage: z.custom<Locale>(isSupportedLocale),
    timezone: z.string().min(1),
  });

type FormData = z.infer<ReturnType<typeof createSchema>>;

export function GeneralSettings() {
  const { currentOrganization } = useOrganization();
  const [documentValue, setDocumentValue] = useState("");
  const [copied, setCopied] = useState(false);
  const t = useTranslations();
  const schema = useMemo(() => createSchema(t), [t]);

  // The browser's IANA list, read after mount so server and client markup match.
  const [timeZones, setTimeZones] = useState<string[]>([]);
  useEffect(() => {
    try {
      setTimeZones(Intl.supportedValuesOf("timeZone"));
    } catch {
      setTimeZones([]);
    }
  }, []);

  const updateMutation = useUpdateOrganizationMutation(currentOrganization?.id || "");
  const { hasProduct } = useOrganizationProducts(currentOrganization?.id || "");

  const {
    control,
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors, isDirty, dirtyFields },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: currentOrganization?.name || "",
      legalName: currentOrganization?.legalName || "",
      document: "",
      defaultLanguage: currentOrganization?.defaultLanguage ?? DEFAULT_LANGUAGE,
      timezone: currentOrganization?.timezone ?? DEFAULT_TIMEZONE,
    },
  });

  // Load the saved values as the form's baseline (reset, not setValue, so the
  // form doesn't count them as unsaved changes).
  const savedName = currentOrganization?.name || "";
  const savedLegalName = currentOrganization?.legalName || "";
  const savedDocument = currentOrganization?.document ? formatDocument(currentOrganization.document) : "";
  const savedLanguage = currentOrganization?.defaultLanguage ?? DEFAULT_LANGUAGE;
  const savedTimezone = currentOrganization?.timezone ?? DEFAULT_TIMEZONE;
  const discard = useCallback(() => {
    setDocumentValue(savedDocument);
    reset({
      name: savedName,
      legalName: savedLegalName,
      document: savedDocument,
      defaultLanguage: savedLanguage,
      timezone: savedTimezone,
    });
  }, [reset, savedName, savedLegalName, savedDocument, savedLanguage, savedTimezone]);

  // The saved zone stays selectable even if this browser does not list it.
  const timeZoneOptions = timeZones.includes(savedTimezone) ? timeZones : [savedTimezone, ...timeZones];

  useEffect(() => {
    discard();
  }, [discard]);

  const handleDocumentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const masked = maskDocument(e.target.value);
    setDocumentValue(masked);
    setValue("document", masked, { shouldValidate: true, shouldDirty: true });
  };

  const onSubmit = (data: FormData) => {
    updateMutation.mutate(
      {
        name: data.name,
        legalName: data.legalName || undefined,
        document: data.document || undefined,
        // Only when changed: an API without these columns rejects unknown fields.
        ...(data.defaultLanguage !== savedLanguage ? { defaultLanguage: data.defaultLanguage } : {}),
        ...(data.timezone !== savedTimezone ? { timezone: data.timezone } : {}),
      },
      { onSuccess: () => reset(data) }
    );
  };

  const changes = Object.keys(dirtyFields).length;
  const docIsValid = documentValue && !errors.document && isValidDocument(documentValue);

  return (
    <div className="flex flex-col gap-5">
      <SettingsHeader
        title={t("org.general.title")}
        description={t("org.general.description")}
      />

      <Panel>
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <FormRow label={t("org.general.nameLabel")} htmlFor="orgName" hint={t("org.general.nameHint")}>
            <input
              id="orgName"
              placeholder={t("org.general.namePlaceholder")}
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? "orgName-error" : undefined}
              className={deInputClass}
              {...register("name")}
            />
            <FieldError id="orgName-error" message={errors.name?.message} />
          </FormRow>

          <FormRow label={t("org.general.legalNameLabel")} htmlFor="legalName" optional hint={t("org.general.legalNameHint")}>
            <input
              id="legalName"
              placeholder={t("org.general.legalNamePlaceholder")}
              aria-invalid={!!errors.legalName}
              aria-describedby={errors.legalName ? "legalName-error" : undefined}
              className={deInputClass}
              {...register("legalName")}
            />
            <FieldError id="legalName-error" message={errors.legalName?.message} />
          </FormRow>

          <FormRow label={t("org.general.documentLabel")} htmlFor="document" hint={t("org.general.documentHint")}>
            <input
              id="document"
              inputMode="numeric"
              placeholder={t("org.general.documentPlaceholder")}
              value={documentValue}
              onChange={handleDocumentChange}
              maxLength={18}
              aria-invalid={!!errors.document}
              aria-describedby={errors.document ? "document-error" : undefined}
              className={`${deInputClass} font-de-mono`}
            />
            <FieldError id="document-error" message={errors.document?.message} />
            {docIsValid && (
              <p className="m-0 mt-1.5 flex items-center gap-1.5 text-xs leading-4 text-de-success">
                <Check className="size-3.5" strokeWidth={2} aria-hidden="true" />
                {documentValue.length > 14 ? t("org.general.cnpjValid") : t("org.general.cpfValid")}
              </p>
            )}
          </FormRow>

          <FormRow
            label={t("settings.organization.language")}
            htmlFor="defaultLanguage"
            hint={t("settings.organization.languageHint")}
          >
            <Controller
              control={control}
              name="defaultLanguage"
              render={({ field }) => (
                <LanguageSelect id="defaultLanguage" value={field.value} onChange={field.onChange} onBlur={field.onBlur} />
              )}
            />
          </FormRow>

          <FormRow label={t("settings.organization.timezone")} htmlFor="timezone" hint={t("settings.organization.timezoneHint")}>
            {/* Controlled: the options arrive after mount, the value must survive that. */}
            <Controller
              control={control}
              name="timezone"
              render={({ field }) => (
                <select id="timezone" className={`${deInputClass} de-select`} {...field}>
                  {timeZoneOptions.map((zone) => (
                    <option key={zone} value={zone}>
                      {zone.replaceAll("_", " ")}
                    </option>
                  ))}
                </select>
              )}
            />
          </FormRow>

          <FormRow label={t("org.general.orgIdLabel")} htmlFor="orgId" hint={t("org.general.orgIdHint")}>
            <div className="flex max-w-[420px] gap-2">
              <input id="orgId" value={currentOrganization?.id ?? ""} readOnly className={`${deInputClass} bg-de-surface-sunken font-de-mono text-[13px] text-de-ink-muted`} />
              <Button
                variant="secondary"
                aria-label={t("org.general.copyId")}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(currentOrganization?.id ?? "");
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  } catch {
                    document.getElementById("orgId")?.focus();
                    (document.getElementById("orgId") as HTMLInputElement | null)?.select();
                  }
                }}
              >
                {copied ? <Check strokeWidth={2} aria-hidden="true" /> : <Copy strokeWidth={1.75} aria-hidden="true" />}
              </Button>
            </div>
          </FormRow>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-de-border bg-de-surface-sunken px-6 py-3.5">
            <span className="mr-auto text-[13px] text-de-ink-muted" aria-live="polite">
              {isDirty ? t("org.general.unsaved", { count: changes }) : t("org.general.allSaved")}
            </span>
            <Button variant="ghost" onClick={discard} disabled={!isDirty || updateMutation.isPending}>
              {t("org.general.discard")}
            </Button>
            <Button type="submit" variant="primary" disabled={!isDirty || updateMutation.isPending}>
              {updateMutation.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
              {updateMutation.isPending ? t("org.general.saving") : t("org.general.save")}
            </Button>
          </div>
        </form>
      </Panel>

      {hasProduct(CUSTOMER_PRODUCT) && <PortalAddressSettings />}
    </div>
  );
}
