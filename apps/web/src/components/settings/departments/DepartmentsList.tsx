"use client";

import { useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useListDepartmentsQuery } from "@/hooks/api/organizations/departments/list-departments.query";
import { Department } from "@/types/department";
import { EditDepartmentDialog } from "./EditDepartmentDialog";
import { DeleteDepartmentDialog } from "./DeleteDepartmentDialog";
import { DepartmentMembersSheet } from "./DepartmentMembersSheet";
import { MoreHorizontal, Pencil, Trash, Users, Search } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { useDebounce } from "@/hooks/use-debounce";
import { OrganizationPermissionGuard } from "../../guards/OrganizationPermissionGuard";
import { Building2 } from "lucide-react";

interface DepartmentsListProps {
  organizationId: string;
}

export function DepartmentsList({ organizationId }: DepartmentsListProps) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 500);
  const [editDepartment, setEditDepartment] = useState<Department | null>(null);
  const [deleteDepartment, setDeleteDepartment] = useState<Department | null>(
    null
  );
  const [viewMembersDepartmentId, setViewMembersDepartmentId] = useState<
    string | null
  >(null);

  const { data, isLoading } = useListDepartmentsQuery({
    organizationId,
    page,
    limit: 20,
    search: debouncedSearch,
  });

  return (
    <>
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar departamentos..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 shadow-sm transition-all duration-200 hover:shadow-md"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="rounded-md border p-4">
                <div className="flex items-center gap-4">
                  <Skeleton variant="circular" className="h-10 w-10 flex-shrink-0" />
                  <div className="flex-1 space-y-2">
                    <Skeleton variant="text" className="h-4 w-1/3" />
                    <Skeleton variant="text" className="h-3 w-2/3" />
                  </div>
                  <Skeleton variant="rectangular" className="h-8 w-20 rounded-md" />
                  <Skeleton variant="rectangular" className="h-8 w-8 rounded-md" />
                </div>
              </div>
            ))}
          </div>
        ) : data?.departments && data.departments.length > 0 ? (
          <>
            {/* Desktop Table View */}
            <div className="hidden @[768px]:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Descrição</TableHead>
                    <TableHead className="text-center">Membros</TableHead>
                    <TableHead className="w-[70px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.departments.map((department) => (
                    <TableRow key={department.id}>
                      <TableCell className="font-medium">
                        {department.name}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {department.description || "-"}
                      </TableCell>
                      <TableCell className="text-center">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setViewMembersDepartmentId(department.id)
                          }
                          className="shadow-sm transition-all duration-200 hover:shadow-md"
                        >
                          <Users className="mr-2 h-4 w-4" />
                          {department.memberCount || 0}
                        </Button>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="shadow-sm transition-all duration-200 hover:shadow-md">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="shadow-lg">
                            <OrganizationPermissionGuard permission="departments.manage">
                              <DropdownMenuItem
                                onClick={() => setEditDepartment(department)}
                                className="transition-colors duration-200"
                              >
                                <Pencil className="mr-2 h-4 w-4" />
                                Editar
                              </DropdownMenuItem>
                            </OrganizationPermissionGuard>

                            <OrganizationPermissionGuard permission="departments.manage">
                              <DropdownMenuItem
                                onClick={() =>
                                  setViewMembersDepartmentId(department.id)
                                }
                                className="transition-colors duration-200"
                              >
                                <Users className="mr-2 h-4 w-4" />
                                Gerenciar Membros
                              </DropdownMenuItem>
                            </OrganizationPermissionGuard>

                            <OrganizationPermissionGuard permission="departments.manage">
                              <DropdownMenuItem
                                onClick={() => setDeleteDepartment(department)}
                                className="text-destructive transition-colors duration-200"
                              >
                                <Trash className="mr-2 h-4 w-4" />
                                Deletar
                              </DropdownMenuItem>
                            </OrganizationPermissionGuard>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Card View */}
            <div className="@[768px]:hidden space-y-3">
              {data.departments.map((department) => (
                <div
                  key={department.id}
                  className="group border rounded-lg p-4 sm:p-5 space-y-3 shadow-sm transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 bg-card"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium truncate text-sm sm:text-base">
                        {department.name}
                      </h3>
                      <p className="text-xs sm:text-sm text-muted-foreground line-clamp-2 mt-1">
                        {department.description || "Sem descrição"}
                      </p>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="shadow-sm transition-all duration-200 hover:shadow-md flex-shrink-0">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="shadow-lg">
                        <OrganizationPermissionGuard permission="departments.manage">
                          <DropdownMenuItem
                            onClick={() => setEditDepartment(department)}
                            className="transition-colors duration-200"
                          >
                            <Pencil className="mr-2 h-4 w-4" />
                            Editar
                          </DropdownMenuItem>
                        </OrganizationPermissionGuard>

                        <OrganizationPermissionGuard permission="departments.manage">
                          <DropdownMenuItem
                            onClick={() =>
                              setViewMembersDepartmentId(department.id)
                            }
                            className="transition-colors duration-200"
                          >
                            <Users className="mr-2 h-4 w-4" />
                            Gerenciar Membros
                          </DropdownMenuItem>
                        </OrganizationPermissionGuard>

                        <OrganizationPermissionGuard permission="departments.manage">
                          <DropdownMenuItem
                            onClick={() => setDeleteDepartment(department)}
                            className="text-destructive transition-colors duration-200"
                          >
                            <Trash className="mr-2 h-4 w-4" />
                            Deletar
                          </DropdownMenuItem>
                        </OrganizationPermissionGuard>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full shadow-sm transition-all duration-200 hover:shadow-md"
                    onClick={() => setViewMembersDepartmentId(department.id)}
                  >
                    <Users className="mr-2 h-4 w-4" />
                    {department.memberCount || 0} membros
                  </Button>
                </div>
              ))}
            </div>

            {data.totalPages > 1 && (
              <div className="flex flex-col @[600px]:flex-row @[600px]:items-center @[600px]:justify-between gap-3 sm:gap-4">
                <div className="text-xs sm:text-sm text-muted-foreground hidden @[600px]:block">
                  Página {page} de {data.totalPages} ({data.total} total)
                </div>
                <div className="flex gap-2 justify-center @[600px]:justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="shadow-sm transition-all duration-200 hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Anterior
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setPage((p) => Math.min(data.totalPages, p + 1))
                    }
                    disabled={page === data.totalPages}
                    className="shadow-sm transition-all duration-200 hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Próxima
                  </Button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="py-8 sm:py-12">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Building2 className="h-8 w-8 sm:h-10 sm:w-10" />
                </EmptyMedia>
                <EmptyTitle>
                  {search
                    ? "Nenhum departamento encontrado"
                    : "Nenhum departamento cadastrado"}
                </EmptyTitle>
                <EmptyDescription>
                  {search
                    ? "Nenhum departamento encontrado com o termo de busca"
                    : "Comece criando seu primeiro departamento para organizar os membros da equipe"}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        )}
      </div>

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
        departmentId={viewMembersDepartmentId}
        open={!!viewMembersDepartmentId}
        onOpenChange={(open) => !open && setViewMembersDepartmentId(null)}
      />
    </>
  );
}
