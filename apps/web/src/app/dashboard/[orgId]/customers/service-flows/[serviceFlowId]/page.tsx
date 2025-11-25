"use client";

import { use, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useServiceFlowQuery } from "@/hooks/api/service-flows/use-service-flow.query";
import { useUpdateServiceFlowMutation } from "@/hooks/api/service-flows/use-update-service-flow.mutation";
import { useCreateServiceFlowMutation } from "@/hooks/api/service-flows/use-create-service-flow.mutation";
import { useCreateServiceFlowStepMutation } from "@/hooks/api/service-flows/use-create-service-flow-step.mutation";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useOrganizationProduct } from "@/hooks/use-product";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ArrowLeft, Plus } from "lucide-react";
import { ServiceFlowVisualEditor } from "@/components/service-flows/ServiceFlowVisualEditor";

type Props = {
  params: Promise<{ orgId: string; serviceFlowId: string }>;
};

export default function ServiceFlowDetailPage({ params }: Props) {
  const { orgId, serviceFlowId } = use(params);
  const router = useRouter();
  const { hasPermission } = useOrganization();
  const hasProduct = useOrganizationProduct(orgId);

  const isNew = serviceFlowId === "new";

  const { data: serviceFlow, isLoading } = useServiceFlowQuery(
    orgId,
    serviceFlowId,
    {
      enabled: !isNew,
    }
  );

  const updateMutation = useUpdateServiceFlowMutation({
    organizationId: orgId,
    serviceFlowId: serviceFlowId,
  });

  const createMutation = useCreateServiceFlowMutation({
    organizationId: orgId,
  });

  const createStepMutation = useCreateServiceFlowStepMutation({
    organizationId: orgId,
    serviceFlowId: serviceFlowId,
  });

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);

  // Step creation dialog state
  const [isCreateStepDialogOpen, setIsCreateStepDialogOpen] = useState(false);
  const [stepName, setStepName] = useState("");
  const [stepDescription, setStepDescription] = useState("");
  const [stepIsActive, setStepIsActive] = useState(true);

  // Update form when data loads
  useEffect(() => {
    if (serviceFlow && !isNew) {
      setName(serviceFlow.name);
      setDescription(serviceFlow.description || "");
      setIsActive(serviceFlow.isActive);
    }
  }, [serviceFlow, isNew]);

  const canUpdate = hasPermission("service-flows.update");

  if (!hasProduct("customer-management")) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-muted-foreground">
            O produto Gestão de Clientes não está ativo para esta organização.
          </p>
        </div>
      </div>
    );
  }

  if (!isNew && isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() =>
            router.push(`/dashboard/${orgId}/customers/service-flows`)
          }
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {isNew
              ? "Novo Fluxo de Serviço"
              : serviceFlow?.name || "Carregando..."}
          </h1>
          <p className="text-muted-foreground mt-2">
            {isNew
              ? "Crie um novo fluxo de serviço"
              : "Configure os passos e dependências do fluxo"}
          </p>
        </div>
      </div>

      {/* Form */}
      <Card>
        <CardHeader>
          <CardTitle>Informações Básicas</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nome</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Processo de Onboarding"
              disabled={!canUpdate}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="description">Descrição</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descreva o fluxo de serviço..."
              disabled={!canUpdate}
              rows={3}
            />
          </div>
          <div className="flex items-center space-x-2">
            <Switch
              id="isActive"
              checked={isActive}
              onCheckedChange={setIsActive}
              disabled={!canUpdate}
            />
            <Label htmlFor="isActive">Ativo</Label>
          </div>
          {(canUpdate || isNew) && (
            <Button
              onClick={() => {
                if (isNew) {
                  createMutation.mutate(
                    {
                      name,
                      description: description || undefined,
                      isActive,
                    },
                    {
                      onSuccess: (data) => {
                        router.push(
                          `/dashboard/${orgId}/customers/service-flows/${data.id}`
                        );
                      },
                    }
                  );
                } else {
                  updateMutation.mutate({
                    name,
                    description: description || undefined,
                    isActive,
                  });
                }
              }}
              disabled={
                isNew ? createMutation.isPending : updateMutation.isPending
              }
            >
              {isNew
                ? createMutation.isPending
                  ? "Criando..."
                  : "Criar"
                : updateMutation.isPending
                  ? "Salvando..."
                  : "Salvar"}
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Visual Editor */}
      {!isNew && serviceFlow && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Editor Visual de Fluxo</CardTitle>
              {canUpdate && serviceFlow.steps.length > 0 && (
                <Dialog
                  open={isCreateStepDialogOpen}
                  onOpenChange={setIsCreateStepDialogOpen}
                >
                  <DialogTrigger asChild>
                    <Button size="sm">
                      <Plus className="h-4 w-4 mr-2" />
                      Adicionar Passo
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Criar Novo Passo</DialogTitle>
                      <DialogDescription>
                        Adicione um novo passo ao fluxo de serviço
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <div className="space-y-2">
                        <Label htmlFor="stepName">Nome do Passo</Label>
                        <Input
                          id="stepName"
                          value={stepName}
                          onChange={(e) => setStepName(e.target.value)}
                          placeholder="Ex: Coleta de Documentos"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="stepDescription">
                          Descrição (opcional)
                        </Label>
                        <Textarea
                          id="stepDescription"
                          value={stepDescription}
                          onChange={(e) => setStepDescription(e.target.value)}
                          placeholder="Descreva o que acontece neste passo..."
                          rows={3}
                        />
                      </div>
                      <div className="flex items-center space-x-2">
                        <Switch
                          id="stepIsActive"
                          checked={stepIsActive}
                          onCheckedChange={setStepIsActive}
                        />
                        <Label htmlFor="stepIsActive">Ativo</Label>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button
                        variant="outline"
                        onClick={() => {
                          setIsCreateStepDialogOpen(false);
                          setStepName("");
                          setStepDescription("");
                          setStepIsActive(true);
                        }}
                      >
                        Cancelar
                      </Button>
                      <Button
                        onClick={() => {
                          if (!stepName.trim()) {
                            return;
                          }
                          createStepMutation.mutate(
                            {
                              name: stepName,
                              description: stepDescription || undefined,
                              isActive: stepIsActive,
                            },
                            {
                              onSuccess: () => {
                                setIsCreateStepDialogOpen(false);
                                setStepName("");
                                setStepDescription("");
                                setStepIsActive(true);
                              },
                            }
                          );
                        }}
                        disabled={
                          createStepMutation.isPending || !stepName.trim()
                        }
                      >
                        {createStepMutation.isPending
                          ? "Criando..."
                          : "Criar Passo"}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {serviceFlow.steps.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-[600px] border rounded-lg bg-muted/50">
                <p className="text-muted-foreground mb-4">
                  Nenhum passo criado ainda
                </p>
                {canUpdate && (
                  <Dialog
                    open={isCreateStepDialogOpen}
                    onOpenChange={setIsCreateStepDialogOpen}
                  >
                    <DialogTrigger asChild>
                      <Button variant="outline">
                        <Plus className="h-4 w-4 mr-2" />
                        Criar Primeiro Passo
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Criar Primeiro Passo</DialogTitle>
                        <DialogDescription>
                          Adicione o primeiro passo ao fluxo de serviço
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div className="space-y-2">
                          <Label htmlFor="stepNameEmpty">Nome do Passo</Label>
                          <Input
                            id="stepNameEmpty"
                            value={stepName}
                            onChange={(e) => setStepName(e.target.value)}
                            placeholder="Ex: Coleta de Documentos"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="stepDescriptionEmpty">
                            Descrição (opcional)
                          </Label>
                          <Textarea
                            id="stepDescriptionEmpty"
                            value={stepDescription}
                            onChange={(e) => setStepDescription(e.target.value)}
                            placeholder="Descreva o que acontece neste passo..."
                            rows={3}
                          />
                        </div>
                        <div className="flex items-center space-x-2">
                          <Switch
                            id="stepIsActiveEmpty"
                            checked={stepIsActive}
                            onCheckedChange={setStepIsActive}
                          />
                          <Label htmlFor="stepIsActiveEmpty">Ativo</Label>
                        </div>
                      </div>
                      <DialogFooter>
                        <Button
                          variant="outline"
                          onClick={() => {
                            setIsCreateStepDialogOpen(false);
                            setStepName("");
                            setStepDescription("");
                            setStepIsActive(true);
                          }}
                        >
                          Cancelar
                        </Button>
                        <Button
                          onClick={() => {
                            if (!stepName.trim()) {
                              return;
                            }
                            createStepMutation.mutate(
                              {
                                name: stepName,
                                description: stepDescription || undefined,
                                isActive: stepIsActive,
                              },
                              {
                                onSuccess: () => {
                                  setIsCreateStepDialogOpen(false);
                                  setStepName("");
                                  setStepDescription("");
                                  setStepIsActive(true);
                                },
                              }
                            );
                          }}
                          disabled={
                            createStepMutation.isPending || !stepName.trim()
                          }
                        >
                          {createStepMutation.isPending
                            ? "Criando..."
                            : "Criar Passo"}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                )}
              </div>
            ) : (
              <ServiceFlowVisualEditor
                organizationId={orgId}
                serviceFlowId={serviceFlowId}
                initialSteps={serviceFlow.steps}
              />
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
