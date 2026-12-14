"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button, Callout, Panel, PanelHeader } from "@/components/de";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useUpdateOrganizationSlug } from "@/hooks/api/organizations/use-update-organization-slug.mutation";
import { buildPortalUrl } from "@/lib/portal-url";
import { FieldError, FormRow, deInputClass } from "./SettingsSection";

const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;

/** The organization's client portal subdomain (`Endereço do portal`). */
export function PortalAddressSettings() {
  const t = useTranslations();
  const { currentOrganization, hasPermission } = useOrganization();
  const orgId = currentOrganization?.id ?? "";
  const savedSlug = currentOrganization?.slug ?? "";
  const canEdit = hasPermission("settings.edit");

  const [slug, setSlug] = useState(savedSlug);
  const [serverError, setServerError] = useState<string | null>(null);
  const mutation = useUpdateOrganizationSlug(orgId);

  useEffect(() => {
    setSlug(savedSlug);
  }, [savedSlug]);

  if (!currentOrganization?.slug) return null;

  const normalized = slug.trim().toLowerCase();
  const dirty = normalized !== savedSlug;
  const invalid = dirty && !SLUG_PATTERN.test(normalized);
  const preview = buildPortalUrl(SLUG_PATTERN.test(normalized) ? normalized : savedSlug);
  const error = invalid ? t("org.portalAddress.invalid") : serverError ?? undefined;

  const handleSave = () => {
    setServerError(null);
    mutation.mutate(normalized, {
      onSuccess: (data) => setSlug(data.slug),
      onError: (e: unknown) => {
        const status = (e as { response?: { status?: number } }).response?.status;
        if (status === 409 || status === 400) {
          const message = (e as { response?: { data?: { message?: string } } }).response?.data?.message;
          setServerError(message ?? null);
        }
      },
    });
  };

  return (
    <Panel aria-label={t("org.portalAddress.title")}>
      <PanelHeader title={t("org.portalAddress.title")} size="sm" />
      <FormRow
        label={t("org.portalAddress.label")}
        htmlFor="portalSlug"
        hint={t("org.portalAddress.hint")}
      >
        <input
          id="portalSlug"
          value={slug}
          onChange={(e) => {
            setSlug(e.target.value);
            setServerError(null);
          }}
          disabled={!canEdit}
          maxLength={40}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={!!error}
          aria-describedby={error ? "portalSlug-error" : undefined}
          className={`${deInputClass} font-de-mono`}
        />
        <FieldError id="portalSlug-error" message={error} />
        {preview && (
          <p className="m-0 mt-1.5 font-de-mono text-xs leading-4 break-all text-de-ink-muted">{preview}</p>
        )}
        {dirty && !invalid && (
          <Callout tone="warning" className="mt-3 max-w-[420px]">
            {t("org.portalAddress.warning")}
          </Callout>
        )}
      </FormRow>
      {canEdit && (
        <div className="flex items-center justify-end gap-2 border-t border-de-border bg-de-surface-sunken px-6 py-3.5">
          <Button variant="ghost" onClick={() => { setSlug(savedSlug); setServerError(null); }} disabled={!dirty || mutation.isPending}>
            {t("org.portalAddress.discard")}
          </Button>
          <Button variant="primary" onClick={handleSave} disabled={!dirty || invalid || mutation.isPending}>
            {mutation.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
            {mutation.isPending ? t("org.portalAddress.saving") : t("org.portalAddress.save")}
          </Button>
        </div>
      )}
    </Panel>
  );
}
