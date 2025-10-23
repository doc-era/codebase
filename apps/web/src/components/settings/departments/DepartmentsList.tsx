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
import { useDebounce } from "@/hooks/use-debounce";
import { OrganizationPermissionGuard } from "../../guards/OrganizationPermissionGuard";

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
              className="pl-9"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : data?.departments && data.departments.length > 0 ? (
          <>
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
                      >
                        <Users className="mr-2 h-4 w-4" />
                        {department.memberCount || 0}
                      </Button>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <OrganizationPermissionGuard permission="departments.manage">
                            <DropdownMenuItem
                              onClick={() => setEditDepartment(department)}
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
                            >
                              <Users className="mr-2 h-4 w-4" />
                              Gerenciar Membros
                            </DropdownMenuItem>
                          </OrganizationPermissionGuard>

                          <OrganizationPermissionGuard permission="departments.manage">
                            <DropdownMenuItem
                              onClick={() => setDeleteDepartment(department)}
                              className="text-destructive"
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

            {data.totalPages > 1 && (
              <div className="flex items-center justify-between">
                <div className="text-sm text-muted-foreground">
                  Página {page} de {data.totalPages} ({data.total} total)
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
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
                  >
                    Próxima
                  </Button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            {search
              ? "Nenhum departamento encontrado"
              : "Nenhum departamento cadastrado"}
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
