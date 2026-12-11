"use client";

import { use, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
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

function ActiveCheckbox({
  id,
  checked,
  onChange,
  disabled,
}: {
  id: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  const t = useTranslations();
  return (
    <label htmlFor={id} className="flex items-center gap-2 text-sm">
      <input
        id={id}
        type="checkbox"
        className="size-4 accent-[var(--de-brand)]"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      {t("customers.serviceFlows.detail.fields.active")}
    </label>
  );
}

export default function ServiceFlowDetailPage({ params }: Props) {
  const { orgId, serviceFlowId } = use(params);
  const t = useTranslations();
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
      <div className="flex flex-col gap-4" aria-busy="true" aria-label={t("customers.serviceFlows.detail.loadingAria")}>
        <SkeletonLine className="h-16 w-full" />
        <SkeletonLine className="h-96 w-full" />
      </div>
    );
  }

  if (!isNew && isError) {
    return (
      <Panel>
        <PanelError title={t("customers.serviceFlows.detail.loadError")} onRetry={refetch} retrying={isRefetching} />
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

  const infoFields = (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="name" className={labelClass}>
          {t("customers.serviceFlows.detail.fields.name")}
        </label>
        <input
          id="name"
          className={inputClass}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t("customers.serviceFlows.detail.fields.namePlaceholder")}
          disabled={!isNew && !canUpdate}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="description" className={labelClass}>
          {t("customers.serviceFlows.detail.fields.description")} <span className="font-normal text-de-ink-subtle">{t("customers.serviceFlows.detail.fields.optional")}</span>
        </label>
        <textarea
          id="description"
          className={textareaClass}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t("customers.serviceFlows.detail.fields.descriptionPlaceholder")}
          disabled={!isNew && !canUpdate}
          rows={3}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="service-folder-template" className={labelClass}>
          {t("customers.serviceFlows.detail.fields.folderTemplate")}
        </label>
        <FolderTemplateEditor
          id="service-folder-template"
          value={folderTemplate}
          onChange={setFolderTemplate}
          disabled={!isNew && !canUpdate}
          helperText={t("customers.serviceFlows.detail.fields.folderTemplateHelper")}
        />
      </div>
      <ActiveCheckbox id="isActive" checked={isActive} onChange={setIsActive} disabled={!isNew && !canUpdate} />
    </div>
  );

  const crumbs = [
    { label: t("customers.serviceFlows.list.title"), href: `/dashboard/${orgId}/customers/service-flows` },
    { label: isNew ? t("customers.serviceFlows.list.new") : serviceFlow?.name || t("customers.serviceFlows.detail.fallbackName") },
  ];

  return (
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
      <PageHeader
        crumbs={crumbs}
        title={isNew ? t("customers.serviceFlows.list.new") : serviceFlow?.name || t("customers.serviceFlows.detail.fallbackName")}
        badge={!isNew && serviceFlow && <ActiveBadge active={serviceFlow.isActive} />}
        description={
          isNew
            ? t("customers.serviceFlows.detail.newDescription")
            : t("customers.serviceFlows.detail.description", { count: steps.length })
        }
        actions={
          !isNew && (
            <>
              <Button onClick={() => setIsInfoOpen(true)}>{canUpdate ? t("customers.serviceFlows.detail.editInfo") : t("customers.serviceFlows.detail.viewInfo")}</Button>
              {canUpdate && (
                <Button variant="primary" onClick={() => setIsCreateStepDialogOpen(true)}>
                  <Plus strokeWidth={1.75} aria-hidden="true" />
                  {t("customers.serviceFlows.detail.addStep")}
                </Button>
              )}
            </>
          )
        }
      />

      {isNew && (
        <Panel className="max-w-[720px]">
          <PanelHeader title={t("customers.serviceFlows.detail.infoTitle")} size="sm" />
          <div className="p-5">{infoFields}</div>
          <div className="flex justify-end border-t border-de-border px-5 py-3">
            <Button variant="primary" onClick={saveInfo} disabled={saving}>
              {saving ? t("customers.serviceFlows.detail.creating") : t("customers.serviceFlows.detail.create")}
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
              title={t("customers.serviceFlows.detail.noStepsTitle")}
              action={
                canUpdate && (
                  <Button size="sm" onClick={() => setIsCreateStepDialogOpen(true)}>
                    <Plus strokeWidth={1.75} aria-hidden="true" />
                    {t("customers.serviceFlows.detail.addFirstStep")}
                  </Button>
                )
              }
            >
              {t("customers.serviceFlows.detail.noStepsHint")}
            </PanelEmpty>
          </Panel>
        ) : (
          <ServiceFlowVisualEditor organizationId={orgId} serviceFlowId={serviceFlowId} initialSteps={steps} />
        ))}

      <Dialog open={isInfoOpen} onOpenChange={(open) => (open ? setIsInfoOpen(true) : closeInfo())}>
        <DialogContent className={dialogClass}>
          <DialogHeader>
            <DialogTitle className={dialogTitleClass}>{t("customers.serviceFlows.detail.infoDialog.title")}</DialogTitle>
            <DialogDescription>{t("customers.serviceFlows.detail.infoDialog.description")}</DialogDescription>
          </DialogHeader>
          {infoFields}
          <DialogFooter>
            <Button onClick={closeInfo}>{t("customers.serviceFlows.detail.infoDialog.cancel")}</Button>
            {canUpdate && (
              <Button variant="primary" onClick={saveInfo} disabled={saving}>
                {saving ? t("customers.serviceFlows.detail.infoDialog.saving") : t("customers.serviceFlows.detail.infoDialog.save")}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isCreateStepDialogOpen} onOpenChange={setIsCreateStepDialogOpen}>
        <DialogContent className={dialogClass}>
          <DialogHeader>
            <DialogTitle className={dialogTitleClass}>{t("customers.serviceFlows.detail.stepDialog.title")}</DialogTitle>
            <DialogDescription>{t("customers.serviceFlows.detail.stepDialog.description")}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="stepName" className={labelClass}>
                {t("customers.serviceFlows.detail.stepDialog.name")}
              </label>
              <input
                id="stepName"
                className={inputClass}
                value={stepName}
                onChange={(e) => setStepName(e.target.value)}
                placeholder={t("customers.serviceFlows.detail.stepDialog.namePlaceholder")}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="stepDescription" className={labelClass}>
                {t("customers.serviceFlows.detail.fields.description")} <span className="font-normal text-de-ink-subtle">{t("customers.serviceFlows.detail.fields.optional")}</span>
              </label>
              <textarea
                id="stepDescription"
                className={textareaClass}
                value={stepDescription}
                onChange={(e) => setStepDescription(e.target.value)}
                placeholder={t("customers.serviceFlows.detail.stepDialog.descriptionPlaceholder")}
                rows={3}
              />
            </div>
            <ActiveCheckbox id="stepIsActive" checked={stepIsActive} onChange={setStepIsActive} />
          </div>
          <DialogFooter>
            <Button
              onClick={() => {
                setIsCreateStepDialogOpen(false);
                resetStep();
              }}
            >
              {t("customers.serviceFlows.detail.stepDialog.cancel")}
            </Button>
            <Button variant="primary" onClick={createStep} disabled={createStepMutation.isPending || !stepName.trim()}>
              {createStepMutation.isPending ? t("customers.serviceFlows.detail.stepDialog.creating") : t("customers.serviceFlows.detail.stepDialog.create")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
