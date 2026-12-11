"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Upload } from "lucide-react";
import { Button, buttonClass, Panel, PanelHeader } from "@/components/de";
import { CreateDocumentDialog } from "@/components/documents/documents";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";

/** Shown on Início while the organization has no documents yet. */
export function OnboardingPanel({ orgId, orgName }: { orgId: string; orgName?: string }) {
  const t = useTranslations();
  const [uploadOpen, setUploadOpen] = useState(false);

  const steps = [
    {
      title: t("auth.onboarding.steps.departments.title"),
      body: t("auth.onboarding.steps.departments.body"),
      action: (
        <OrganizationPermissionGuard permission="departments.manage">
          <Link href={`/dashboard/${orgId}/settings/departments`} className={buttonClass({ variant: "secondary", size: "sm" })}>
            {t("auth.onboarding.steps.departments.action")}
          </Link>
        </OrganizationPermissionGuard>
      ),
    },
    {
      title: t("auth.onboarding.steps.members.title"),
      body: t("auth.onboarding.steps.members.body"),
      action: (
        <OrganizationPermissionGuard permission="settings.view">
          <Link href={`/dashboard/${orgId}/settings/members`} className={buttonClass({ variant: "secondary", size: "sm" })}>
            {t("auth.onboarding.steps.members.action")}
          </Link>
        </OrganizationPermissionGuard>
      ),
    },
    {
      title: t("auth.onboarding.steps.documents.title"),
      body: t("auth.onboarding.steps.documents.body"),
      action: (
        <Button variant="primary" size="sm" onClick={() => setUploadOpen(true)}>
          {t("auth.onboarding.steps.documents.action")}
        </Button>
      ),
    },
  ];

  return (
    <>
      <Panel aria-labelledby="home-onboarding">
        <PanelHeader
          titleId="home-onboarding"
          title={orgName ? t("auth.onboarding.titleWithOrg", { organization: orgName }) : t("auth.onboarding.title")}
          description={t("auth.onboarding.description")}
        />
        <ol className="m-0 list-none p-0">
          {steps.map((step, i) => (
            <li key={step.title} className="flex flex-wrap items-start gap-x-3.5 gap-y-2 border-t border-de-border px-6 py-4 first:border-t-0">
              <span
                aria-hidden="true"
                className="grid size-6 shrink-0 place-items-center rounded-full border-[1.5px] border-de-border-strong bg-de-surface font-de-mono text-xs font-semibold text-de-ink-muted"
              >
                {i + 1}
              </span>
              <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-0.5">
                <span className="font-medium text-de-ink">{step.title}</span>
                <span className="text-[13px] leading-[18px] text-de-ink-muted">{step.body}</span>
              </div>
              {step.action}
            </li>
          ))}
        </ol>
      </Panel>

      <div className="flex flex-col items-center gap-3 rounded-de-lg border-[1.5px] border-dashed border-de-border-strong bg-de-surface px-6 py-12 text-center font-de-sans">
        <span className="grid size-12 place-items-center rounded-de-lg bg-de-brand-soft text-de-brand-ink">
          <Upload className="size-5" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <h2 className="m-0 font-de-display text-[15px] leading-[22px] font-semibold text-de-ink">
          {t("auth.onboarding.empty.title")}
        </h2>
        <p className="m-0 max-w-[46ch] text-sm text-de-ink-muted">
          {t("auth.onboarding.empty.description")}
        </p>
        <Button variant="primary" onClick={() => setUploadOpen(true)}>
          <Upload strokeWidth={1.75} aria-hidden="true" />
          {t("auth.onboarding.empty.upload")}
        </Button>
      </div>

      <CreateDocumentDialog open={uploadOpen} onOpenChange={setUploadOpen} organizationId={orgId} folderId={undefined} />
    </>
  );
}
