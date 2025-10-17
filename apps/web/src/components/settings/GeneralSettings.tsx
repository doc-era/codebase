"use client";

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
import { useOrganization } from "@/contexts/OrganizationContext";

export function GeneralSettings() {
  const { currentOrganization } = useOrganization();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Configurações Gerais</h2>
        <p className="text-muted-foreground">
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
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="orgName">Nome da Organização</Label>
            <Input
              id="orgName"
              defaultValue={currentOrganization?.name}
              placeholder="Minha Organização"
            />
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
          <Button>Salvar Alterações</Button>
        </CardContent>
      </Card>
    </div>
  );
}
