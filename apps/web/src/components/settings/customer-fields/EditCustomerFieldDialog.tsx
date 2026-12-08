"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/de";
import { dialogClass, dialogTitleClass, inputClass, textareaClass } from "@/components/customers/ui";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";
import { useUpdateCustomerFieldMutation } from "@/hooks/api/customers/use-update-customer-field.mutation";
import { CustomerField, CustomerFieldType } from "@/hooks/api/customers/use-customer-fields.query";

const updateFieldSchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres").max(255).optional(),
  key: z
    .string()
    .min(2, "Chave deve ter pelo menos 2 caracteres")
    .regex(/^[a-z][a-z0-9_]*$/, "Chave deve começar com letra minúscula e conter apenas letras minúsculas, números e underscores")
    .optional(),
  type: z.enum(["text", "number", "date", "boolean", "select", "multi_select"]).optional(),
  isRequired: z.boolean().optional(),
  defaultValue: z.string().optional().nullable(),
  options: z.array(z.string()).optional().nullable(),
  displayOrder: z.number().optional(),
  isActive: z.boolean().optional(),
});

type UpdateFieldFormData = z.infer<typeof updateFieldSchema>;

interface EditCustomerFieldDialogProps {
  field: CustomerField;
  organizationId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditCustomerFieldDialog({
  field,
  organizationId,
  open,
  onOpenChange,
}: EditCustomerFieldDialogProps) {
  const updateMutation = useUpdateCustomerFieldMutation({
    organizationId,
    fieldId: field.id,
  });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<UpdateFieldFormData>({
    resolver: zodResolver(updateFieldSchema),
    defaultValues: {
      name: field.name,
      key: field.key,
      type: field.type,
      isRequired: field.isRequired,
      defaultValue: field.defaultValue,
      options: field.options,
      displayOrder: field.displayOrder,
      isActive: field.isActive,
    },
  });

  const fieldType = watch("type");
  const needsOptions = fieldType === "select" || fieldType === "multi_select";
  const [optionsText, setOptionsText] = useState(
    field.options ? field.options.join("\n") : ""
  );

  useEffect(() => {
    if (open) {
      reset({
        name: field.name,
        key: field.key,
        type: field.type,
        isRequired: field.isRequired,
        defaultValue: null,
        options: field.options,
        displayOrder: field.displayOrder,
        isActive: field.isActive,
      });
      setOptionsText(field.options ? field.options.join("\n") : "");
    }
  }, [open, field, reset]);

  const onSubmit = async (data: UpdateFieldFormData) => {
    try {
      const options = needsOptions && optionsText.trim()
        ? optionsText.split("\n").filter((opt) => opt.trim())
        : null;

      await updateMutation.mutateAsync({
        name: data.name,
        key: data.key,
        type: data.type as CustomerFieldType,
        isRequired: data.isRequired,
        defaultValue: data.defaultValue || null,
        options,
        displayOrder: data.displayOrder,
        isActive: data.isActive,
      });

      onOpenChange(false);
    } catch {
      // Error is handled by the mutation
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`${dialogClass} max-w-2xl max-h-[90vh] overflow-y-auto`}>
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogHeader>
            <DialogTitle className={dialogTitleClass}>Editar campo</DialogTitle>
            <DialogDescription>
              Edite as informações do campo personalizado.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Nome do Campo</Label>
              <Input
                id="name"
                placeholder="Ex: Data de Nascimento"
                {...register("name")}
                className={errors.name ? "border-destructive" : ""}
              />
              {errors.name && (
                <p className="text-sm text-de-danger">{errors.name.message}</p>
              )}
            </div>

            <div className="grid gap-2">
              <Label htmlFor="key">Chave (Key)</Label>
              <Input
                id="key"
                placeholder="Ex: birth_date"
                {...register("key")}
                className={errors.key ? "border-destructive" : ""}
              />
              {errors.key && (
                <p className="text-sm text-de-danger">{errors.key.message}</p>
              )}
            </div>

            <div className="grid gap-2">
              <Label htmlFor="type">Tipo</Label>
              <Select
                value={watch("type")}
                onValueChange={(value) => setValue("type", value as UpdateFieldFormData["type"])}
              >
                <SelectTrigger className={inputClass}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="text">Texto</SelectItem>
                  <SelectItem value="number">Número</SelectItem>
                  <SelectItem value="date">Data</SelectItem>
                  <SelectItem value="boolean">Sim/Não</SelectItem>
                  <SelectItem value="select">Seleção Única</SelectItem>
                  <SelectItem value="multi_select">Seleção Múltipla</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {needsOptions && (
              <div className="grid gap-2">
                <Label htmlFor="options">Opções</Label>
                <Textarea
                  className={textareaClass}
                  id="options"
                  placeholder="Uma opção por linha"
                  value={optionsText}
                  onChange={(e) => setOptionsText(e.target.value)}
                  rows={5}
                />
              </div>
            )}

            <div className="grid gap-2">
              <Label htmlFor="defaultValue">Valor Padrão (Opcional)</Label>
              <Input
                className={inputClass}
                id="defaultValue"
                placeholder="Valor padrão para o campo"
                {...register("defaultValue")}
              />
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="isRequired"
                checked={watch("isRequired")}
                onCheckedChange={(checked) => setValue("isRequired", !!checked)}
              />
              <Label htmlFor="isRequired" className="cursor-pointer">
                Campo obrigatório
              </Label>
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="isActive"
                checked={watch("isActive")}
                onCheckedChange={(checked) => setValue("isActive", !!checked)}
              />
              <Label htmlFor="isActive" className="cursor-pointer">
                Campo ativo
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenChange(false)}
              disabled={updateMutation.isPending}
            >
              Cancelar
            </Button>
            <Button variant="primary" type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Salvar alterações
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

