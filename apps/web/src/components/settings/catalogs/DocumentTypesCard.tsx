"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import { Pencil, Plus, Search, Tag, Trash2 } from "lucide-react";
import { Button, Panel, PanelEmpty, PanelError, PanelHeader, SkeletonLine } from "@/components/de";
import { CreateDocumentTypeDialog } from "@/components/documents/document-types/CreateDocumentTypeDialog";
import { EditDocumentTypeDialog } from "@/components/documents/document-types/EditDocumentTypeDialog";
import { DeleteDocumentTypeDialog } from "@/components/documents/document-types/DeleteDocumentTypeDialog";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { useListDocumentTypesQuery } from "@/hooks/api/documents/document-types/use-list-document-types.query";
import { useListApprovalPoliciesQuery } from "@/hooks/api/workflows/policies/use-list-approval-policies.query";
import { useOrganizationProducts } from "@/hooks/use-product";
import type { DocumentType } from "@/types/document";

export function DocumentTypesCard({ orgId }: { orgId: string }) {
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<DocumentType | null>(null);
  const [deleting, setDeleting] = useState<DocumentType | null>(null);

  const { hasProduct } = useOrganizationProducts(orgId);
  const hasWorkflows = hasProduct("document-workflows");

  const { data, isLoading, isError, refetch, isRefetching } = useListDocumentTypesQuery({ organizationId: orgId, search, limit: 100 });
  const { data: policiesData } = useListApprovalPoliciesQuery({ orgId, limit: 100, enabled: hasWorkflows });

  // Which approval flows apply to each type. A flow without types applies to all documents.
  const flowsByType = useMemo(() => {
    const map = new Map<string, string[]>();
    const forAll: string[] = [];
    for (const policy of policiesData?.policies ?? []) {
      if (!policy.isActive) continue;
      if (!policy.documentTypes?.length) forAll.push(policy.name);
      policy.documentTypes?.forEach((t) => map.set(t.id, [...(map.get(t.id) ?? []), policy.name]));
    }
    return { map, forAll };
  }, [policiesData]);

  const types = data?.documentTypes ?? [];

  return (
    <>
      <Panel aria-label="Tipos de documento">
        <PanelHeader
          title="Tipos de documento"
          description="Categorias que organizam os documentos e definem quais fluxos de aprovação se aplicam a cada um."
          actions={
            <OrganizationPermissionGuard permission="document-types.create">
              <CreateDocumentTypeDialog
                organizationId={orgId}
                trigger={
                  <Button size="sm">
                    <Plus strokeWidth={1.75} aria-hidden="true" />
                    Novo tipo
                  </Button>
                }
              />
            </OrganizationPermissionGuard>
          }
        />
        <div className="flex flex-wrap items-center gap-2 border-b border-de-border px-4 py-3">
          <label className="relative flex min-w-[180px] flex-[1_1_200px] items-center sm:max-w-[300px]">
            <span className="sr-only">Buscar tipo de documento</span>
            <Search className="pointer-events-none absolute left-2.5 size-4 text-de-ink-subtle" strokeWidth={1.75} aria-hidden="true" />
            <input
              id="busca-tipos"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar tipo"
              className="h-8 w-full rounded-de-sm border border-de-border-strong bg-de-surface pr-2.5 pl-8 text-[13px] text-de-ink placeholder:text-de-ink-subtle focus:border-de-focus-ring focus:outline-2 focus:outline-offset-0 focus:outline-de-focus-ring"
            />
          </label>
          {!isLoading && !(isError && !data) && (
            <span className="ml-auto font-de-mono text-xs text-de-ink-subtle tabular-nums">
              {types.length === 1 ? "1 tipo" : `${types.length} tipos`}
            </span>
          )}
        </div>

        {isLoading ? (
          <div className="flex flex-col gap-3 p-5" aria-busy="true" aria-label="Carregando tipos">
            {[0, 1, 2].map((i) => (
              <SkeletonLine key={i} className="h-9 w-full" />
            ))}
          </div>
        ) : isError && !data ? (
          <PanelError title="Não foi possível carregar os tipos de documento" onRetry={refetch} retrying={isRefetching} />
        ) : types.length === 0 ? (
          <PanelEmpty icon={<Tag strokeWidth={1.75} />} title={search ? `Nenhum tipo encontrado para “${search}”` : "Nenhum tipo de documento"}>
            {search ? "Confira a grafia ou limpe a busca." : "Crie tipos como Contrato, Política ou Procuração para organizar os documentos."}
          </PanelEmpty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead className="bg-de-surface-sunken">
                <tr className="text-left text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-muted uppercase">
                  <th className="px-4 py-2.5">Tipo</th>
                  {hasWorkflows && <th className="px-4 py-2.5">Fluxos de aprovação</th>}
                  <th className="px-4 py-2.5">Criado em</th>
                  <th className="w-24 px-4 py-2.5">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {types.map((type) => {
                  const flows = [...(flowsByType.map.get(type.id) ?? []), ...flowsByType.forAll];
                  return (
                    <tr key={type.id} className="border-t border-de-border hover:bg-de-surface-hover">
                      <td className="h-12 px-4">
                        <div className="flex items-center gap-2.5">
                          <span className="grid size-8 shrink-0 place-items-center rounded-de-sm bg-de-brand-soft text-de-brand-ink" aria-hidden="true">
                            <Tag className="size-4" strokeWidth={1.75} />
                          </span>
                          <span className="font-medium text-de-ink">{type.name}</span>
                        </div>
                      </td>
                      {hasWorkflows && (
                        <td className="px-4 text-[13px]">
                          {flows.length ? flows.join(", ") : <span className="text-de-ink-subtle">Nenhum</span>}
                        </td>
                      )}
                      <td className="px-4 text-[13px] text-de-ink-muted tabular-nums">{format(new Date(type.createdAt), "dd/MM/yyyy")}</td>
                      <td className="pr-3">
                        <div className="flex justify-end gap-1">
                          <OrganizationPermissionGuard permission="document-types.update">
                            <button
                              type="button"
                              onClick={() => setEditing(type)}
                              aria-label={`Editar ${type.name}`}
                              className="grid size-8 place-items-center rounded-de-sm text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring"
                            >
                              <Pencil className="size-4" strokeWidth={1.75} />
                            </button>
                          </OrganizationPermissionGuard>
                          <OrganizationPermissionGuard permission="document-types.delete">
                            <button
                              type="button"
                              onClick={() => setDeleting(type)}
                              aria-label={`Excluir ${type.name}`}
                              className="grid size-8 place-items-center rounded-de-sm text-de-ink-muted hover:bg-de-danger-soft hover:text-de-danger focus-visible:outline-2 focus-visible:outline-de-focus-ring"
                            >
                              <Trash2 className="size-4" strokeWidth={1.75} />
                            </button>
                          </OrganizationPermissionGuard>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {editing && (
        <EditDocumentTypeDialog
          organizationId={orgId}
          documentType={editing}
          open
          onOpenChange={(open) => !open && setEditing(null)}
        />
      )}
      {deleting && (
        <DeleteDocumentTypeDialog
          organizationId={orgId}
          documentType={deleting}
          open
          onOpenChange={(open) => !open && setDeleting(null)}
        />
      )}
    </>
  );
}
