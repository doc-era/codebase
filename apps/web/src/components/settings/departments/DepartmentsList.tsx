"use client";

import { type MouseEvent, useState } from "react";
import { useTranslations } from "next-intl";
import { Building2, ChevronRight, MoreHorizontal, Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import { Button, Panel, PanelEmpty, PanelError, SkeletonLine } from "@/components/de";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useListDepartmentsQuery } from "@/hooks/api/organizations/departments/list-departments.query";
import { useDebounce } from "@/hooks/use-debounce";
import { Department } from "@/types/department";
import { OrganizationPermissionGuard } from "../../guards/OrganizationPermissionGuard";
import { CreateDepartmentDialog } from "./CreateDepartmentDialog";
import { EditDepartmentDialog } from "./EditDepartmentDialog";
import { DeleteDepartmentDialog } from "./DeleteDepartmentDialog";
import { DepartmentMembersSheet } from "./DepartmentMembersSheet";

const PAGE_SIZE = 20;

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2)).toUpperCase();
}

/** Departments page: header, searchable list, and the members panel. */
export function DepartmentsList({ organizationId }: { organizationId: string }) {
  const t = useTranslations();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 400);
  const [createOpen, setCreateOpen] = useState(false);
  const [editDepartment, setEditDepartment] = useState<Department | null>(null);
  const [deleteDepartment, setDeleteDepartment] = useState<Department | null>(null);
  const [openDepartmentId, setOpenDepartmentId] = useState<string | null>(null);

  const { data, isLoading, isError, refetch, isRefetching } = useListDepartmentsQuery({
    organizationId,
    page,
    limit: PAGE_SIZE,
    search: debouncedSearch,
  });
  const departments = data?.departments ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;

  // Clicks on the row open the members panel; the row's own menu is left alone.
  const openRow = (id: string) => (e: MouseEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest("button, a, [role='menuitem']")) return;
    if (!e.currentTarget.contains(e.target as Node)) return;
    setOpenDepartmentId(id);
  };

  return (
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h1 className="m-0 font-de-display text-2xl leading-8 font-semibold">{t("org.departments.title")}</h1>
          <p className="m-0 max-w-[68ch] text-de-ink-muted">
            {t("org.departments.description")}
          </p>
        </div>
        <OrganizationPermissionGuard permission="departments.manage">
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            <Plus strokeWidth={1.75} aria-hidden="true" />
            {t("org.departments.new")}
          </Button>
        </OrganizationPermissionGuard>
      </div>

      <Panel aria-label={t("org.departments.listAria")}>
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-de-border px-4 py-3">
          <label className="relative flex min-w-[200px] flex-[1_1_240px] items-center sm:max-w-[320px]">
            <span className="sr-only">{t("org.departments.searchLabel")}</span>
            <Search className="pointer-events-none absolute left-2.5 size-4 text-de-ink-subtle" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={t("org.departments.searchPlaceholder")}
              className="h-8 w-full rounded-de-sm border border-de-border-strong bg-de-surface pr-2.5 pl-8 text-[13px] text-de-ink placeholder:text-de-ink-subtle focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-de-focus-ring"
            />
          </label>
          {!isLoading && !(isError && !data) && (
            <span className="font-de-mono text-xs text-de-ink-muted">
              {t("org.departments.count", { count: total })}
            </span>
          )}
        </div>

        {/* Body */}
        {isLoading ? (
          <div className="flex flex-col gap-3 p-4" aria-busy="true" aria-label={t("org.departments.loadingAria")}>
            {[0, 1, 2, 3].map((i) => (
              <SkeletonLine key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : isError && !data ? (
          <PanelError title={t("org.departments.loadError")} onRetry={refetch} retrying={isRefetching} />
        ) : departments.length === 0 ? (
          debouncedSearch ? (
            <PanelEmpty icon={<Search strokeWidth={1.75} />} title={t("org.departments.emptySearchTitle")}>
              {t("org.departments.emptySearch", { term: debouncedSearch })}
            </PanelEmpty>
          ) : (
            <PanelEmpty
              icon={<Building2 strokeWidth={1.75} />}
              title={t("org.departments.emptyTitle")}
              action={
                <OrganizationPermissionGuard permission="departments.manage">
                  <Button variant="secondary" size="sm" onClick={() => setCreateOpen(true)}>
                    <Plus strokeWidth={1.75} aria-hidden="true" />
                    {t("org.departments.createFirst")}
                  </Button>
                </OrganizationPermissionGuard>
              }
            >
              {t("org.departments.emptyDescription")}
            </PanelEmpty>
          )
        ) : (
          <ul className="m-0 list-none p-0">
            {departments.map((d) => {
              const count = d.memberCount ?? 0;
              return (
                <li
                  key={d.id}
                  onClick={openRow(d.id)}
                  className="flex cursor-pointer items-center gap-3 border-t border-de-border px-4 py-3 first:border-t-0 hover:bg-de-surface-hover"
                >
                  <span
                    aria-hidden="true"
                    className="grid size-9 shrink-0 place-items-center rounded-de-md bg-de-brand-soft text-xs font-semibold text-de-brand-ink"
                  >
                    {initials(d.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => setOpenDepartmentId(d.id)}
                      className="max-w-full truncate rounded-de-xs text-left font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring"
                    >
                      {d.name}
                    </button>
                    <p className="m-0 truncate text-xs leading-4 text-de-ink-subtle">
                      {d.description || t("org.departments.noDescription")}
                    </p>
                  </div>
                  <span className="hidden shrink-0 items-center gap-1.5 text-[13px] text-de-ink-muted tabular-nums sm:inline-flex">
                    <Users className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    {t("org.departments.members", { count })}
                  </span>
                  <OrganizationPermissionGuard permission="departments.manage">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          aria-label={t("org.departments.actionsFor", { name: d.name })}
                          className="grid size-8 shrink-0 place-items-center rounded-de-sm text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring"
                        >
                          <MoreHorizontal className="size-4" strokeWidth={1.75} />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48 font-de-sans">
                        <DropdownMenuItem onClick={() => setOpenDepartmentId(d.id)}>
                          <Users className="mr-2 size-4" />
                          {t("org.departments.menu.people")}
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setEditDepartment(d)}>
                          <Pencil className="mr-2 size-4" />
                          {t("org.departments.menu.edit")}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-de-danger focus:text-de-danger" onClick={() => setDeleteDepartment(d)}>
                          <Trash2 className="mr-2 size-4" />
                          {t("org.departments.menu.delete")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </OrganizationPermissionGuard>
                  <ChevronRight className="size-4 shrink-0 text-de-ink-subtle" aria-hidden="true" />
                </li>
              );
            })}
          </ul>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between gap-3 border-t border-de-border px-4 py-3">
            <span className="text-xs text-de-ink-muted tabular-nums">
              {t("org.departments.pageOf", { page, totalPages })}
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => setPage((p) => p - 1)} disabled={page === 1}>
                {t("org.ui.previous")}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setPage((p) => p + 1)} disabled={page >= totalPages}>
                {t("org.ui.next")}
              </Button>
            </div>
          </div>
        )}
      </Panel>

      <CreateDepartmentDialog organizationId={organizationId} open={createOpen} onOpenChange={setCreateOpen} />
      <EditDepartmentDialog
        organizationId={organizationId}
        department={editDepartment}
        open={!!editDepartment}
        onOpenChange={(open) => !open && setEditDepartment(null)}
      />
      <DeleteDepartmentDialog
        organizationId={organizationId}
        department={deleteDepartment}
        open={!!deleteDepartment}
        onOpenChange={(open) => !open && setDeleteDepartment(null)}
      />
      <DepartmentMembersSheet
        organizationId={organizationId}
        departmentId={openDepartmentId}
        open={!!openDepartmentId}
        onOpenChange={(open) => !open && setOpenDepartmentId(null)}
        onEdit={(department) => setEditDepartment(department)}
      />
    </div>
  );
}
