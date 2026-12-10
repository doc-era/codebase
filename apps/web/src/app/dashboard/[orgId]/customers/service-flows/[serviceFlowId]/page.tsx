"use client";

import { use, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useServiceFlowQuery } from "@/hooks/api/service-flows/use-service-flow.query";
import { useUpdateServiceFlowMutation } from "@/hooks/api/service-flows/use-update-service-flow.mutation";
import { useCreateServiceFlowMutation } from "@/hooks/api/service-flows/use-create-service-flow.mutation";
import { useCreateServiceFlowStepMutation } from "@/hooks/api/service-flows/use-create-service-flow-step.mutation";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useOrganizationProducts } from "@/hooks/use-product";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Plus, Workflow } from "lucide-react";
import { Button, Panel, PanelEmpty, PanelError, PanelHeader, SkeletonLine } from "@/components/de";
import {
  ActiveBadge,
  dialogClass,
  dialogTitleClass,
  inputClass,
  labelClass,
  CustomerProductFallback,
  PageHeader,
  textareaClass,
} from "@/components/customers/ui";
import { FolderTemplateEditor } from "@/components/customers/FolderTemplateEditor";
import { ServiceFlowVisualEditor } from "@/components/service-flows/ServiceFlowVisualEditor";

type Props = {
  params: Promise<{ orgId: string; serviceFlowId: string }>;
};

export default function ServiceFlowDetailPage({ params }: Props) {
  const { orgId, serviceFlowId } = use(params);
  const router = useRouter();
  const { hasPermission } = useOrganization();
  const {
    productStatus,
    refetch: retryProducts,
    isRefetching: isRetryingProducts,
  } = useOrganizationProducts(orgId);
  const customerProduct = productStatus("customer-management");

  const isNew = serviceFlowId === "new";

  const { data: serviceFlow, isLoading, isError, refetch, isRefetching } = useServiceFlowQuery(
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
  const [folderTemplate, setFolderTemplate] = useState<string[]>([]);

  // Step creation dialog state
  const [isCreateStepDialogOpen, setIsCreateStepDialogOpen] = useState(false);
  const [stepName, setStepName] = useState("");
  const [stepDescription, setStepDescription] = useState("");
  const [stepIsActive, setStepIsActive] = useState(true);
  const [isInfoOpen, setIsInfoOpen] = useState(false);

  // Update form when data loads
  useEffect(() => {
    if (serviceFlow && !isNew) {
      setName(serviceFlow.name);
      setDescription(serviceFlow.description || "");
      setIsActive(serviceFlow.isActive);
      setFolderTemplate(serviceFlow.folderTemplate ?? []);
    }
  }, [serviceFlow, isNew]);

  const canUpdate = hasPermission("service-flows.update");

  if (customerProduct !== "active") {
    return (
      <CustomerProductFallback status={customerProduct} onRetry={() => retryProducts()} retrying={isRetryingProducts} />
    );
  }

  if (!isNew && isLoading) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Carregando serviço">
        <SkeletonLine className="h-16 w-full" />
        <SkeletonLine className="h-96 w-full" />
      </div>
    );
  }

  if (!isNew && isError) {
    return (
      <Panel>
        <PanelError title="Não foi possível carregar o serviço" onRetry={refetch} retrying={isRefetching} />
      </Panel>
    );
  }

  const closeInfo = () => {
    if (serviceFlow) {
      setName(serviceFlow.name);
      setDescription(serviceFlow.description || "");
      setIsActive(serviceFlow.isActive);
      setFolderTemplate(serviceFlow.folderTemplate ?? []);
    }
    setIsInfoOpen(false);
  };

  const saveInfo = () => {
    const data = { name, description: description || undefined, isActive, folderTemplate };
    if (isNew) {
      createMutation.mutate(data, {
        onSuccess: (created) => router.push(`/dashboard/${orgId}/customers/service-flows/${created.id}`),
      });
    } else {
      updateMutation.mutate(data, { onSuccess: () => setIsInfoOpen(false) });
    }
  };

  const resetStep = () => {
    setStepName("");
    setStepDescription("");
    setStepIsActive(true);
  };

  const createStep = () => {
    if (!stepName.trim()) return;
    createStepMutation.mutate(
      { name: stepName, description: stepDescription || undefined, isActive: stepIsActive },
      {
        onSuccess: () => {
          setIsCreateStepDialogOpen(false);
          resetStep();
        },
      }
    );
  };

  const saving = isNew ? createMutation.isPending : updateMutation.isPending;
  const steps = serviceFlow?.steps ?? [];

  const checkbox = (id: string, checked: boolean, onChange: (value: boolean) => void, disabled?: boolean) => (
    <label htmlFor={id} className="flex items-center gap-2 text-sm">
      <input
        id={id}
        type="checkbox"
        className="size-4 accent-[var(--de-brand)]"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      Ativo
    </label>
  );

  const infoFields = (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="name" className={labelClass}>
          Nome
        </label>
        <input
          id="name"
          className={inputClass}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ex: Regularização de obra"
          disabled={!isNew && !canUpdate}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="description" className={labelClass}>
          Descrição <span className="font-normal text-de-ink-subtle">(opcional)</span>
        </label>
        <textarea
          id="description"
          className={textareaClass}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Descreva o serviço"
          disabled={!isNew && !canUpdate}
          rows={3}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="service-folder-template" className={labelClass}>
          Pastas padrão do serviço
        </label>
        <FolderTemplateEditor
          id="service-folder-template"
          value={folderTemplate}
          onChange={setFolderTemplate}
          disabled={!isNew && !canUpdate}
          helperText="Criadas dentro da pasta do serviço quando ele começa para um cliente."
        />
      </div>
      {checkbox("isActive", isActive, setIsActive, !isNew && !canUpdate)}
    </div>
  );

  const crumbs = [
    { label: "Serviços", href: `/dashboard/${orgId}/customers/service-flows` },
    { label: isNew ? "Novo serviço" : serviceFlow?.name || "Serviço" },
  ];

  return (
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
      <PageHeader
        crumbs={crumbs}
        title={isNew ? "Novo serviço" : serviceFlow?.name || "Serviço"}
        badge={!isNew && serviceFlow && <ActiveBadge active={serviceFlow.isActive} />}
        description={
          isNew
            ? "Dê um nome ao serviço. As etapas vêm em seguida."
            : `${steps.length} ${steps.length === 1 ? "etapa" : "etapas"} · arraste de uma etapa a outra para criar uma dependência`
        }
        actions={
          !isNew && (
            <>
              <Button onClick={() => setIsInfoOpen(true)}>{canUpdate ? "Editar informações" : "Ver informações"}</Button>
              {canUpdate && (
                <Button variant="primary" onClick={() => setIsCreateStepDialogOpen(true)}>
                  <Plus strokeWidth={1.75} aria-hidden="true" />
                  Adicionar etapa
                </Button>
              )}
            </>
          )
        }
      />

      {isNew && (
        <Panel className="max-w-[720px]">
          <PanelHeader title="Informações" size="sm" />
          <div className="p-5">{infoFields}</div>
          <div className="flex justify-end border-t border-de-border px-5 py-3">
            <Button variant="primary" onClick={saveInfo} disabled={saving}>
              {saving ? "Criando..." : "Criar serviço"}
            </Button>
          </div>
        </Panel>
      )}

      {!isNew &&
        serviceFlow &&
        (steps.length === 0 ? (
          <Panel>
            <PanelEmpty
              icon={<Workflow strokeWidth={1.75} />}
              title="Nenhuma etapa ainda"
              action={
                canUpdate && (
                  <Button size="sm" onClick={() => setIsCreateStepDialogOpen(true)}>
                    <Plus strokeWidth={1.75} aria-hidden="true" />
                    Adicionar a primeira
                  </Button>
                )
              }
            >
              Adicione a primeira etapa deste serviço.
            </PanelEmpty>
          </Panel>
        ) : (
          <ServiceFlowVisualEditor organizationId={orgId} serviceFlowId={serviceFlowId} initialSteps={steps} />
        ))}

      <Dialog open={isInfoOpen} onOpenChange={(open) => (open ? setIsInfoOpen(true) : closeInfo())}>
        <DialogContent className={dialogClass}>
          <DialogHeader>
            <DialogTitle className={dialogTitleClass}>Informações do serviço</DialogTitle>
            <DialogDescription>Nome, descrição e se pode ser contratado.</DialogDescription>
          </DialogHeader>
          {infoFields}
          <DialogFooter>
            <Button onClick={closeInfo}>Cancelar</Button>
            {canUpdate && (
              <Button variant="primary" onClick={saveInfo} disabled={saving}>
                {saving ? "Salvando..." : "Salvar serviço"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isCreateStepDialogOpen} onOpenChange={setIsCreateStepDialogOpen}>
        <DialogContent className={dialogClass}>
          <DialogHeader>
            <DialogTitle className={dialogTitleClass}>Nova etapa</DialogTitle>
            <DialogDescription>Adicione uma etapa a este serviço.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="stepName" className={labelClass}>
                Nome da etapa
              </label>
              <input
                id="stepName"
                className={inputClass}
                value={stepName}
                onChange={(e) => setStepName(e.target.value)}
                placeholder="Ex: Coleta de documentos"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="stepDescription" className={labelClass}>
                Descrição <span className="font-normal text-de-ink-subtle">(opcional)</span>
              </label>
              <textarea
                id="stepDescription"
                className={textareaClass}
                value={stepDescription}
                onChange={(e) => setStepDescription(e.target.value)}
                placeholder="O que acontece nesta etapa"
                rows={3}
              />
            </div>
            {checkbox("stepIsActive", stepIsActive, setStepIsActive)}
          </div>
          <DialogFooter>
            <Button
              onClick={() => {
                setIsCreateStepDialogOpen(false);
                resetStep();
              }}
            >
              Cancelar
            </Button>
            <Button variant="primary" onClick={createStep} disabled={createStepMutation.isPending || !stepName.trim()}>
              {createStepMutation.isPending ? "Criando..." : "Criar etapa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
