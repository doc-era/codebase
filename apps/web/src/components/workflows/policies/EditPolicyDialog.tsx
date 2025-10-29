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
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUpdateApprovalPolicyMutation } from "@/hooks/api/workflows/policies/use-update-approval-policy.mutation";
import { useUpdateApprovalPolicyStepsMutation } from "@/hooks/api/workflows/policies/use-update-approval-policy-steps.mutation";
import { ApprovalPolicy } from "@/types/approval-workflows";
import { ApprovalPolicyTriggerType } from "@/types/enums";
import { X } from "lucide-react";
import { PolicyStepsForm, PolicyStepFormData } from "./PolicyStepsForm";

const editPolicySchema = z.object({
  name: z
    .string()
    .min(2, "Nome deve ter no mínimo 2 caracteres")
    .max(255, "Nome deve ter no máximo 255 caracteres"),
  description: z.string().max(1000).optional(),
  isActive: z.boolean(),
  triggerType: z.enum(ApprovalPolicyTriggerType),
  documentTypes: z.array(z.string()).optional(),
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
  const [documentTypeInput, setDocumentTypeInput] = useState("");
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

  const form = useForm<EditPolicyFormData>({
    resolver: zodResolver(editPolicySchema),
    defaultValues: {
      name: policy.name,
      description: policy.description || "",
      isActive: policy.isActive,
      triggerType: policy.triggerType,
      documentTypes: policy.documentTypes || [],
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
        documentTypes: policy.documentTypes || [],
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

  console.log(policy);

  const handleAddDocumentType = () => {
    if (documentTypeInput.trim()) {
      const currentTypes = form.getValues("documentTypes") || [];
      if (!currentTypes.includes(documentTypeInput.trim())) {
        form.setValue("documentTypes", [
          ...currentTypes,
          documentTypeInput.trim(),
        ]);
      }
      setDocumentTypeInput("");
    }
  };

  const handleRemoveDocumentType = (type: string) => {
    const currentTypes = form.getValues("documentTypes") || [];
    form.setValue(
      "documentTypes",
      currentTypes.filter((t) => t !== type)
    );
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

  const onSubmitInfo = (data: EditPolicyFormData) => {
    updateMutation.mutate(
      {
        name: data.name,
        description: data.description,
        isActive: data.isActive,
        triggerType: data.triggerType,
        documentTypes: data.documentTypes?.length
          ? data.documentTypes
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
                  name="documentTypes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tipos de Documento (Opcional)</FormLabel>
                      <div className="space-y-2">
                        <div className="flex gap-2">
                          <Input
                            placeholder="Ex: Contrato"
                            value={documentTypeInput}
                            onChange={(e) =>
                              setDocumentTypeInput(e.target.value)
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleAddDocumentType();
                              }
                            }}
                          />
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={handleAddDocumentType}
                          >
                            Adicionar
                          </Button>
                        </div>
                        {field.value && field.value.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {field.value.map((type) => (
                              <Badge key={type} variant="secondary">
                                {type}
                                <button
                                  type="button"
                                  onClick={() => handleRemoveDocumentType(type)}
                                  className="ml-2"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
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
