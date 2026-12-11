"use client";

import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { useTranslations } from "next-intl";
import { GripVertical, Plus, X } from "lucide-react";
import { InlineError } from "@/components/de";
import { useListRolesQuery } from "@/hooks/api/workflows/roles/use-list-roles.query";

export interface PolicyStepFormData {
  id: string;
  stepName: string;
  approverRoleIds: string[];
  isRequired: boolean;
  slaHours: number | null;
}

interface PolicyStepsFormProps {
  orgId: string;
  steps: PolicyStepFormData[];
  onChange: (steps: PolicyStepFormData[]) => void;
  errors?: string;
}

function SortableStepItem({
  step,
  index,
  roles,
  onUpdate,
  onRemove,
  canRemove,
}: {
  step: PolicyStepFormData;
  index: number;
  roles: Array<{ id: string; name: string }>;
  onUpdate: (
    id: string,
    field: keyof PolicyStepFormData,
    value: PolicyStepFormData[keyof PolicyStepFormData]
  ) => void;
  onRemove: (id: string) => void;
  canRemove: boolean;
}) {
  const t = useTranslations();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: step.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const handleRoleToggle = (roleId: string) => {
    const newRoles = step.approverRoleIds.includes(roleId)
      ? step.approverRoleIds.filter((id) => id !== roleId)
      : [...step.approverRoleIds, roleId];
    onUpdate(step.id, "approverRoleIds", newRoles);
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="border rounded-lg p-4 bg-background space-y-3"
    >
      <div className="flex items-start gap-3">
        <div
          {...attributes}
          {...listeners}
          className="cursor-grab active:cursor-grabbing mt-2"
        >
          <GripVertical className="h-5 w-5 text-muted-foreground" />
        </div>

        <div className="flex-1 space-y-3">
          <div className="flex items-center gap-3">
            <Badge variant="outline" className="shrink-0">
              {t("workflows.policies.stepsForm.stepBadge", { order: index + 1 })}
            </Badge>
            <Input
              placeholder={t("workflows.policies.stepsForm.stepNamePlaceholder")}
              value={step.stepName}
              onChange={(e) => onUpdate(step.id, "stepName", e.target.value)}
              className="flex-1"
            />
            {canRemove && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onRemove(step.id)}
                type="button"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>

          <div className="space-y-2">
            <Label>{t("workflows.policies.stepsForm.approversLabel")}</Label>
            <div className="flex flex-wrap gap-2">
              {roles.map((role) => {
                const isSelected = step.approverRoleIds.includes(role.id);
                return (
                  <Badge
                    key={role.id}
                    variant={isSelected ? "default" : "outline"}
                    className="cursor-pointer"
                    onClick={() => handleRoleToggle(role.id)}
                  >
                    {role.name}
                  </Badge>
                );
              })}
            </div>
            {step.approverRoleIds.length === 0 && (
              <p className="text-sm text-destructive">
                {t("workflows.policies.stepsForm.approversRequired")}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex items-center space-x-2">
              <Checkbox
                id={`required-${step.id}`}
                checked={step.isRequired}
                onCheckedChange={(checked) =>
                  onUpdate(step.id, "isRequired", checked === true)
                }
              />
              <label
                htmlFor={`required-${step.id}`}
                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
              >
                {t("workflows.policies.stepsForm.requiredLabel")}
              </label>
            </div>

            <div className="space-y-1">
              <Label htmlFor={`sla-${step.id}`} className="text-xs">
                {t("workflows.policies.stepsForm.slaLabel")}
              </Label>
              <Input
                id={`sla-${step.id}`}
                type="number"
                min="1"
                placeholder={t("workflows.policies.stepsForm.slaPlaceholder")}
                value={step.slaHours || ""}
                onChange={(e) =>
                  onUpdate(
                    step.id,
                    "slaHours",
                    e.target.value ? parseInt(e.target.value) : null
                  )
                }
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PolicyStepsForm({
  orgId,
  steps,
  onChange,
  errors,
}: PolicyStepsFormProps) {
  const t = useTranslations();
  const {
    data: rolesData,
    isError: rolesFailed,
    refetch: retryRoles,
    isRefetching: isRetryingRoles,
  } = useListRolesQuery({
    orgId,
    includeInactive: false,
  });

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = steps.findIndex((step) => step.id === active.id);
      const newIndex = steps.findIndex((step) => step.id === over.id);
      onChange(arrayMove(steps, oldIndex, newIndex));
    }
  };

  const handleAddStep = () => {
    const newStep: PolicyStepFormData = {
      id: `step-${Date.now()}`,
      stepName: "",
      approverRoleIds: [],
      isRequired: true,
      slaHours: null,
    };
    onChange([...steps, newStep]);
  };

  const handleUpdateStep = (
    id: string,
    field: keyof PolicyStepFormData,
    value: PolicyStepFormData[keyof PolicyStepFormData]
  ) => {
    onChange(
      steps.map((step) => (step.id === id ? { ...step, [field]: value } : step))
    );
  };

  const handleRemoveStep = (id: string) => {
    onChange(steps.filter((step) => step.id !== id));
  };

  const roles = rolesData?.roles || [];

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>{t("workflows.policies.stepsForm.title")}</Label>
        <p className="text-sm text-muted-foreground">
          {t("workflows.policies.stepsForm.hint")}
        </p>
      </div>

      {rolesFailed && (
        <InlineError onRetry={retryRoles} retrying={isRetryingRoles}>
          {t("workflows.policies.stepsForm.rolesLoadError")}
        </InlineError>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={steps.map((step) => step.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="space-y-3">
            {steps.map((step, index) => (
              <SortableStepItem
                key={step.id}
                step={step}
                index={index}
                roles={roles}
                onUpdate={handleUpdateStep}
                onRemove={handleRemoveStep}
                canRemove={steps.length > 1}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {errors && <p className="text-sm text-destructive">{errors}</p>}

      <Button
        type="button"
        variant="outline"
        onClick={handleAddStep}
        className="w-full"
      >
        <Plus className="mr-2 h-4 w-4" />
        {t("workflows.policies.stepsForm.add")}
      </Button>
    </div>
  );
}
