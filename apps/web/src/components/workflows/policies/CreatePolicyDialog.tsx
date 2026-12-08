"use client";

import { useState } from "react";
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

const basicInfoSchema = z.object({
  name: z
    .string()
    .min(2, "Nome deve ter no mínimo 2 caracteres")
    .max(255, "Nome deve ter no máximo 255 caracteres"),
  description: z.string().max(1000).optional(),
  triggerType: z.nativeEnum(ApprovalPolicyTriggerType),
  documentTypeIds: z.array(z.string().uuid()).optional(),
});

type BasicInfoFormData = z.infer<typeof basicInfoSchema>;

interface CreatePolicyDialogProps {
  organizationId: string;
  trigger?: React.ReactNode;
}

export function CreatePolicyDialog({
  organizationId,
  trigger,
}: CreatePolicyDialogProps) {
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
      setStepsError("Adicione pelo menos uma etapa");
      return false;
    }

    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      if (!step.stepName.trim()) {
        setStepsError(`Etapa ${i + 1}: Nome da etapa é obrigatório`);
        return false;
      }
      if (step.approverRoleIds.length === 0) {
        setStepsError(
          `Etapa ${i + 1}: Selecione pelo menos um cargo aprovador`
        );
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
            Nova Política
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            Criar Política de Aprovação - Etapa {currentStep} de 2
          </DialogTitle>
          <DialogDescription>
            {currentStep === 1
              ? "Configure as informações básicas da política"
              : "Defina as etapas de aprovação"}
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
                      <FormLabel>Nome da Política</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Ex: Aprovação de Contratos"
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
                      <FormLabel>Descrição (Opcional)</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Descreva o objetivo desta política"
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
                      <FormLabel>Tipo de Gatilho</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Selecione o tipo de gatilho" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value={ApprovalPolicyTriggerType.MANUAL}>
                            Manual
                          </SelectItem>
                          <SelectItem
                            value={ApprovalPolicyTriggerType.AUTO_ON_UPLOAD}
                          >
                            Automático no Upload
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      <FormDescription>
                        Define quando a política será acionada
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
                      <FormLabel>Tipos de Documento (Opcional)</FormLabel>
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
                                ? `${field.value.length} tipo(s) selecionado(s)`
                                : "Selecione tipos de documento"}
                              <Plus className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-full p-0">
                          <Command>
                            <CommandInput placeholder="Buscar tipo de documento..." />
                            <CommandEmpty>Nenhum tipo encontrado.</CommandEmpty>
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
                                  aria-label={`Remover ${docType?.name || typeId}`}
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
                          Não foi possível carregar os tipos de documento.
                        </InlineError>
                      )}
                      <FormDescription>
                        Limite a política a tipos específicos de documentos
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
                  Voltar
                </Button>
              )}
              {currentStep === 1 ? (
                <Button type="button" onClick={handleNext}>
                  Próximo
                </Button>
              ) : (
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? "Criando..." : "Criar Política"}
                </Button>
              )}
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
