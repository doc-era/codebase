"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { InlineError } from "@/components/de";
import { useCreateApprovalPolicyMutation } from "@/hooks/api/workflows/policies/use-create-approval-policy.mutation";
import { useListDocumentTypesQuery } from "@/hooks/api/documents/document-types/use-list-document-types.query";
import { ApprovalPolicyTriggerType } from "@/types/enums";
import { DocumentType } from "@/types/document";
import { Plus, X, Check } from "lucide-react";
import { PolicyStepsForm, PolicyStepFormData } from "./PolicyStepsForm";
import { TRIGGER_TYPE_LABELS } from "./trigger-type-labels";
import type { Translate } from "@/i18n/translate";
import { useTranslations } from "next-intl";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

function makeBasicInfoSchema(t: Translate) {
  return z.object({
    name: z
      .string()
      .min(2, t("workflows.policies.form.nameMin"))
      .max(255, t("workflows.policies.form.nameMax")),
    description: z.string().max(1000).optional(),
    triggerType: z.nativeEnum(ApprovalPolicyTriggerType),
    documentTypeIds: z.array(z.string().uuid()).optional(),
  });
}

type BasicInfoFormData = z.infer<ReturnType<typeof makeBasicInfoSchema>>;

interface CreatePolicyDialogProps {
  organizationId: string;
  trigger?: React.ReactNode;
}

export function CreatePolicyDialog({
  organizationId,
  trigger,
}: CreatePolicyDialogProps) {
  const t = useTranslations();
  const basicInfoSchema = useMemo(() => makeBasicInfoSchema(t), [t]);
  const [open, setOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [documentTypesOpen, setDocumentTypesOpen] = useState(false);
  const [steps, setSteps] = useState<PolicyStepFormData[]>([
    {
      id: "step-1",
      stepName: "",
      approverRoleIds: [],
      isRequired: true,
      slaHours: null,
    },
  ]);
  const [stepsError, setStepsError] = useState<string>("");

  const createMutation = useCreateApprovalPolicyMutation({ organizationId });
  const {
    data: documentTypesData,
    isError: documentTypesFailed,
    refetch: retryDocumentTypes,
    isRefetching: isRetryingDocumentTypes,
  } = useListDocumentTypesQuery({
    organizationId,
    page: 1,
    limit: 100,
  });

  const form = useForm<BasicInfoFormData>({
    resolver: zodResolver(basicInfoSchema),
    defaultValues: {
      name: "",
      description: "",
      triggerType: ApprovalPolicyTriggerType.MANUAL,
      documentTypeIds: [],
    },
  });

  const handleNext = () => {
    setCurrentStep(2);
  };

  const handleBack = () => {
    setCurrentStep(1);
  };

  const validateSteps = (): boolean => {
    if (steps.length === 0) {
      setStepsError(t("workflows.policies.stepErrors.none"));
      return false;
    }

    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      if (!step.stepName.trim()) {
        setStepsError(t("workflows.policies.stepErrors.nameRequired", { order: i + 1 }));
        return false;
      }
      if (step.approverRoleIds.length === 0) {
        setStepsError(t("workflows.policies.stepErrors.rolesRequired", { order: i + 1 }));
        return false;
      }
    }

    setStepsError("");
    return true;
  };

  const onSubmit = (data: BasicInfoFormData) => {
    if (!validateSteps()) {
      return;
    }

    const policyData = {
      name: data.name,
      description: data.description,
      triggerType: data.triggerType,
      documentTypeIds: data.documentTypeIds?.length
        ? data.documentTypeIds
        : undefined,
      steps: steps.map((step) => ({
        stepName: step.stepName,
        approverRoleIds: step.approverRoleIds,
        isRequired: step.isRequired,
        slaHours: step.slaHours ?? undefined,
      })),
    };

    createMutation.mutate(policyData, {
      onSuccess: () => {
        setOpen(false);
        form.reset();
        setSteps([
          {
            id: "step-1",
            stepName: "",
            approverRoleIds: [],
            isRequired: true,
            slaHours: null,
          },
        ]);
        setCurrentStep(1);
        setStepsError("");
      },
    });
  };

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      // Reset form when closing
      form.reset();
      setSteps([
        {
          id: "step-1",
          stepName: "",
          approverRoleIds: [],
          isRequired: true,
          slaHours: null,
        },
      ]);
      setCurrentStep(1);
      setStepsError("");
    }
    setOpen(newOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {trigger || (
          <Button className="w-full @[600px]:w-auto">
            <Plus className="mr-2 h-4 w-4" />
            {t("workflows.policies.create.trigger")}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {t("workflows.policies.create.title", { step: currentStep })}
          </DialogTitle>
          <DialogDescription>
            {currentStep === 1
              ? t("workflows.policies.create.descriptionInfo")
              : t("workflows.policies.create.descriptionSteps")}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {currentStep === 1 && (
              <div className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("workflows.policies.form.nameLabel")}</FormLabel>
                      <FormControl>
                        <Input
                          placeholder={t("workflows.policies.form.namePlaceholder")}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("workflows.policies.form.descriptionLabel")}</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder={t("workflows.policies.form.descriptionPlaceholder")}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="triggerType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("workflows.policies.form.triggerLabel")}</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder={t("workflows.policies.form.triggerPlaceholder")} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value={ApprovalPolicyTriggerType.MANUAL}>
                            {t(TRIGGER_TYPE_LABELS[ApprovalPolicyTriggerType.MANUAL])}
                          </SelectItem>
                          <SelectItem
                            value={ApprovalPolicyTriggerType.AUTO_ON_UPLOAD}
                          >
                            {t(TRIGGER_TYPE_LABELS[ApprovalPolicyTriggerType.AUTO_ON_UPLOAD])}
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      <FormDescription>
                        {t("workflows.policies.form.triggerHint")}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="documentTypeIds"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("workflows.policies.form.docTypesLabel")}</FormLabel>
                      <Popover
                        open={documentTypesOpen}
                        onOpenChange={setDocumentTypesOpen}
                      >
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              role="combobox"
                              className="w-full justify-between"
                            >
                              {field.value && field.value.length > 0
                                ? t("workflows.policies.form.docTypesSelected", { count: field.value.length })
                                : t("workflows.policies.form.docTypesPlaceholder")}
                              <Plus className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-full p-0">
                          <Command>
                            <CommandInput placeholder={t("workflows.policies.form.docTypesSearch")} />
                            <CommandEmpty>{t("workflows.policies.form.docTypesEmpty")}</CommandEmpty>
                            <CommandGroup>
                              {documentTypesData?.documentTypes.map(
                                (docType: DocumentType) => (
                                  <CommandItem
                                    key={docType.id}
                                    onSelect={() => {
                                      const currentValue = field.value || [];
                                      const newValue = currentValue.includes(
                                        docType.id
                                      )
                                        ? currentValue.filter(
                                            (id) => id !== docType.id
                                          )
                                        : [...currentValue, docType.id];
                                      field.onChange(newValue);
                                    }}
                                  >
                                    <Check
                                      className={`mr-2 h-4 w-4 ${
                                        field.value?.includes(docType.id)
                                          ? "opacity-100"
                                          : "opacity-0"
                                      }`}
                                    />
                                    {docType.name}
                                  </CommandItem>
                                )
                              )}
                            </CommandGroup>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      {field.value && field.value.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-2">
                          {field.value.map((typeId) => {
                            const docType =
                              documentTypesData?.documentTypes.find(
                                (dt: DocumentType) => dt.id === typeId
                              );
                            return (
                              <Badge key={typeId} variant="secondary">
                                {docType?.name || typeId}
                                <button
                                  aria-label={t("workflows.policies.form.docTypesRemove", { name: docType?.name || typeId })}
                                  type="button"
                                  onClick={() => {
                                    const newValue = (field.value || []).filter(
                                      (id) => id !== typeId
                                    );
                                    field.onChange(newValue);
                                  }}
                                  className="ml-2"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </Badge>
                            );
                          })}
                        </div>
                      )}
                      {documentTypesFailed && (
                        <InlineError onRetry={retryDocumentTypes} retrying={isRetryingDocumentTypes}>
                          {t("workflows.policies.form.docTypesLoadError")}
                        </InlineError>
                      )}
                      <FormDescription>
                        {t("workflows.policies.form.docTypesHint")}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            {currentStep === 2 && (
              <PolicyStepsForm
                orgId={organizationId}
                steps={steps}
                onChange={setSteps}
                errors={stepsError}
              />
            )}

            <DialogFooter>
              {currentStep === 2 && (
                <Button type="button" variant="outline" onClick={handleBack}>
                  {t("workflows.policies.create.back")}
                </Button>
              )}
              {currentStep === 1 ? (
                <Button type="button" onClick={handleNext}>
                  {t("workflows.policies.create.next")}
                </Button>
              ) : (
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? t("workflows.policies.create.submitting") : t("workflows.policies.create.submit")}
                </Button>
              )}
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
