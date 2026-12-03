"use client";

import { useState } from "react";
import Link from "next/link";
import { Upload } from "lucide-react";
import { Button, buttonClass, Panel, PanelHeader } from "@/components/de";
import { CreateDocumentDialog } from "@/components/documents/documents";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";

/** Shown on Início while the organization has no documents yet. */
export function OnboardingPanel({ orgId, orgName }: { orgId: string; orgName?: string }) {
  const [uploadOpen, setUploadOpen] = useState(false);

  const steps = [
    {
      title: "Crie os departamentos",
      body: "Organize quem vê o quê: cada documento pode ser compartilhado com um ou mais departamentos.",
      action: (
        <OrganizationPermissionGuard permission="departments.manage">
          <Link href={`/dashboard/${orgId}/settings/departments`} className={buttonClass({ variant: "secondary", size: "sm" })}>
            Criar departamentos
          </Link>
        </OrganizationPermissionGuard>
      ),
    },
    {
      title: "Convide sua equipe",
      body: "Cada pessoa recebe um e-mail e entra com as permissões que você escolher.",
      action: (
        <OrganizationPermissionGuard permission="settings.view">
          <Link href={`/dashboard/${orgId}/settings/members`} className={buttonClass({ variant: "secondary", size: "sm" })}>
            Convidar membros
          </Link>
        </OrganizationPermissionGuard>
      ),
    },
    {
      title: "Envie os primeiros documentos",
      body: "Contratos, políticas e alvarás são um bom começo. Ao enviar, você pode definir vencimentos e revisões.",
      action: (
        <Button variant="primary" size="sm" onClick={() => setUploadOpen(true)}>
          Enviar documentos
        </Button>
      ),
    },
  ];

  return (
    <>
      <Panel aria-labelledby="home-onboarding">
        <PanelHeader
          titleId="home-onboarding"
          title={orgName ? `Comece a organizar os documentos da ${orgName}` : "Comece a organizar seus documentos"}
          description="Três passos para deixar a organização pronta para a equipe."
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
          Ainda não há documentos na organização
        </h2>
        <p className="m-0 max-w-[46ch] text-sm text-de-ink-muted">
          Os prazos, aprovações e atividades da equipe vão aparecer nesta página assim que os primeiros documentos forem enviados.
        </p>
        <Button variant="primary" onClick={() => setUploadOpen(true)}>
          <Upload strokeWidth={1.75} aria-hidden="true" />
          Enviar documentos
        </Button>
      </div>

      <CreateDocumentDialog open={uploadOpen} onOpenChange={setUploadOpen} organizationId={orgId} folderId={undefined} />
    </>
  );
}
