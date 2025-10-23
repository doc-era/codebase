"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2 } from "lucide-react";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useUpdateOrganizationMutation } from "@/hooks/api/organizations/use-update-organization.mutation";

const schema = z.object({
  name: z
    .string()
    .min(2, "Nome deve ter pelo menos 2 caracteres")
    .max(100, "Nome deve ter no máximo 100 caracteres"),
});

type FormData = z.infer<typeof schema>;

export function GeneralSettings() {
  const { currentOrganization, setCurrentOrganization } = useOrganization();

  const updateMutation = useUpdateOrganizationMutation(
    currentOrganization?.id || ""
  );

  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: currentOrganization?.name || "",
    },
  });

  const onSubmit = (data: FormData) => {
    updateMutation.mutate(data, {
      onSuccess: (response) => {
        if (currentOrganization) {
          setCurrentOrganization({
            ...currentOrganization,
            name: response.name,
          });
        }
      },
    });
  };

  return (
    <div className="space-y-4 @[600px]:space-y-6 min-w-0 overflow-x-hidden">
      <div>
        <h2 className="text-xl @[600px]:text-2xl font-bold">
          Configurações Gerais
        </h2>
        <p className="text-sm text-muted-foreground">
          Gerencie as informações básicas da sua organização
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Detalhes da Organização</CardTitle>
          <CardDescription>
            Atualize o nome e informações da sua organização
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="orgName">Nome da Organização</Label>
              <Input
                id="orgName"
                placeholder="Minha Organização"
                {...register("name")}
              />
              {errors.name && (
                <Alert variant="destructive">
                  <AlertDescription>{errors.name.message}</AlertDescription>
                </Alert>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="orgId">ID da Organização</Label>
              <Input
                id="orgId"
                value={currentOrganization?.id}
                disabled
                className="text-muted-foreground"
              />
            </div>
            <Button
              type="submit"
              disabled={updateMutation.isPending || !isDirty}
            >
              {updateMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                "Salvar Alterações"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
