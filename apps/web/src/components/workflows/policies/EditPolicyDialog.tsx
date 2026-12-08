"use client";

import { useState, useEffect } from "react";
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
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUpdateApprovalPolicyMutation } from "@/hooks/api/workflows/policies/use-update-approval-policy.mutation";
import { useUpdateApprovalPolicyStepsMutation } from "@/hooks/api/workflows/policies/use-update-approval-policy-steps.mutation";
import { useListDocumentTypesQuery } from "@/hooks/api/documents/document-types/use-list-document-types.query";
import { ApprovalPolicy } from "@/types/approval-workflows";
import { ApprovalPolicyTriggerType } from "@/types/enums";
import { DocumentType } from "@/types/document";
import { X, Plus, Check } from "lucide-react";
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

const editPolicySchema = z.object({
  name: z
    .string()
    .min(2, "Nome deve ter no mínimo 2 caracteres")
    .max(255, "Nome deve ter no máximo 255 caracteres"),
  description: z.string().max(1000).optional(),
  isActive: z.boolean(),
  triggerType: z.enum(ApprovalPolicyTriggerType),
  documentTypeIds: z.array(z.string().uuid()).optional(),
});

type EditPolicyFormData = z.infer<typeof editPolicySchema>;

interface EditPolicyDialogProps {
  policy: ApprovalPolicy;
  orgId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditPolicyDialog({
  policy,
  orgId,
  open,
  onOpenChange,
}: EditPolicyDialogProps) {
  const [documentTypesOpen, setDocumentTypesOpen] = useState(false);
  const [currentTab, setCurrentTab] = useState("info");
  const [steps, setSteps] = useState<PolicyStepFormData[]>([]);
  const [stepsError, setStepsError] = useState<string>("");

  const updateMutation = useUpdateApprovalPolicyMutation({
    organizationId: orgId,
    policyId: policy.id,
  });

  const updateStepsMutation = useUpdateApprovalPolicyStepsMutation({
    organizationId: orgId,
    policyId: policy.id,
  });

  const {
    data: documentTypesData,
    isError: documentTypesFailed,
    refetch: retryDocumentTypes,
    isRefetching: isRetryingDocumentTypes,
  } = useListDocumentTypesQuery({
    organizationId: orgId,
    page: 1,
    limit: 100,
  });

  const form = useForm<EditPolicyFormData>({
    resolver: zodResolver(editPolicySchema),
    defaultValues: {
      name: policy.name,
      description: policy.description || "",
      isActive: policy.isActive,
      triggerType: policy.triggerType,
      documentTypeIds: policy.documentTypes?.map((dt) => dt.id) || [],
    },
  });

  // Update form when policy changes
  useEffect(() => {
    if (open) {
      form.reset({
        name: policy.name,
        description: policy.description || "",
        isActive: policy.isActive,
        triggerType: policy.triggerType,
        documentTypeIds: policy.documentTypes?.map((dt) => dt.id) || [],
      });

      // Initialize steps from policy
      setSteps(
        policy.steps.map((step) => ({
          id: step.id,
          stepName: step.stepName,
          approverRoleIds: step.approverRoleIds,
          isRequired: step.isRequired,
          slaHours: step.slaHours,
        }))
      );
      setCurrentTab("info");
      setStepsError("");
    }
  }, [policy, open, form]);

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

  const onSubmitInfo = (data: EditPolicyFormData) => {
    updateMutation.mutate(
      {
        name: data.name,
        description: data.description,
        isActive: data.isActive,
        triggerType: data.triggerType,
        documentTypeIds: data.documentTypeIds?.length
          ? data.documentTypeIds
          : undefined,
      },
      {
        onSuccess: () => {
          // Don't close dialog, just show success
        },
      }
    );
  };

  const onSubmitSteps = () => {
    if (!validateSteps()) {
      return;
    }

    updateStepsMutation.mutate(
      {
        steps: steps.map((step) => ({
          stepName: step.stepName,
          approverRoleIds: step.approverRoleIds,
          isRequired: step.isRequired,
          slaHours: step.slaHours ?? undefined,
        })),
      },
      {
        onSuccess: () => {
          // Don't close dialog, just show success
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar Política de Aprovação</DialogTitle>
          <DialogDescription>
            Atualize as informações básicas e as etapas da política.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={currentTab} onValueChange={setCurrentTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="info">Informações Básicas</TabsTrigger>
            <TabsTrigger value="steps">Etapas de Aprovação</TabsTrigger>
          </TabsList>

          <TabsContent value="info" className="space-y-4 mt-4">
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(onSubmitInfo)}
                className="space-y-6"
              >
                <FormField
                  control={form.control}
                  name="isActive"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between rounded-lg border p-4">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base">
                          Status da Política
                        </FormLabel>
                        <FormDescription>
                          Política {field.value ? "ativa" : "inativa"}
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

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
                        value={field.value}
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

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                  >
                    Fechar
                  </Button>
                  <Button type="submit" disabled={updateMutation.isPending}>
                    {updateMutation.isPending
                      ? "Salvando..."
                      : "Salvar Informações"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </TabsContent>

          <TabsContent value="steps" className="space-y-4 mt-4">
            <PolicyStepsForm
              orgId={orgId}
              steps={steps}
              onChange={setSteps}
              errors={stepsError}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Fechar
              </Button>
              <Button
                onClick={onSubmitSteps}
                disabled={updateStepsMutation.isPending}
              >
                {updateStepsMutation.isPending
                  ? "Salvando..."
                  : "Salvar Etapas"}
              </Button>
            </DialogFooter>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
