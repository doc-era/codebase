"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Shield, Users } from "lucide-react";
import { useAdminPermissions } from "@/contexts/AdminPermissionsContext";
import { usePermissionSetsListQuery } from "@/hooks/api/admin/permissions/use-permission-sets-list.query";
import { PanelError } from "@/components/de";

export default function PermissionSetsPage() {
  const router = useRouter();
  const { hasPermission, isLoading: permissionsLoading } =
    useAdminPermissions();
  const {
    data: permissionSets = [],
    isLoading: setsLoading,
    isError: setsError,
    refetch: refetchSets,
    isRefetching: setsRefetching,
  } = usePermissionSetsListQuery();

  useEffect(() => {
    // Redirect if user doesn't have permission
    if (!permissionsLoading && !hasPermission("permissions.manage")) {
      router.push("/admin/dashboard");
    }
  }, [permissionsLoading, hasPermission, router]);

  if (permissionsLoading || setsLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!hasPermission("permissions.manage")) {
    return null;
  }

  if (setsError) {
    return (
      <PanelError
        title="Não foi possível carregar os conjuntos de permissões"
        onRetry={refetchSets}
        retrying={setsRefetching}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Conjuntos de Permissões
          </h1>
          <p className="text-muted-foreground mt-2">
            Gerencie grupos de permissões para administradores
          </p>
        </div>
        <Button
          onClick={() => router.push("/admin/dashboard/permission-sets/new")}
        >
          <Plus className="mr-2 h-4 w-4" />
          Novo Conjunto
        </Button>
      </div>

      {/* Permission Sets List */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {permissionSets.map((set) => (
          <Card key={set.id}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <Shield className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">{set.name}</CardTitle>
                </div>
                <div
                  className={`h-2 w-2 rounded-full ${
                    set.isActive ? "bg-green-500" : "bg-gray-400"
                  }`}
                />
              </div>
              <CardDescription>{set.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Permissões:</span>
                  <span className="font-semibold">
                    {set.permissions.length}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Status:</span>
                  <span
                    className={`font-semibold ${
                      set.isActive ? "text-green-600" : "text-gray-600"
                    }`}
                  >
                    {set.isActive ? "Ativo" : "Inativo"}
                  </span>
                </div>
                <div className="flex gap-2 pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() =>
                      router.push(`/admin/dashboard/permission-sets/${set.id}`)
                    }
                  >
                    Configurar
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Empty State */}
      {permissionSets.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Users className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">
              Nenhum conjunto de permissões encontrado
            </h3>
            <p className="text-muted-foreground text-center mb-4">
              Crie seu primeiro conjunto de permissões para começar
            </p>
            <Button
              onClick={() =>
                router.push("/admin/dashboard/permission-sets/new")
              }
            >
              <Plus className="mr-2 h-4 w-4" />
              Criar Conjunto
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
