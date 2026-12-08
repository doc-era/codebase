"use client";

import { useState } from "react";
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
  DialogTrigger,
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
import { Plus, Loader2 } from "lucide-react";
import { useCreateCustomerFieldMutation } from "@/hooks/api/customers/use-create-customer-field.mutation";
import { CustomerFieldType } from "@/hooks/api/customers/use-customer-fields.query";

const createFieldSchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres").max(255),
  key: z
    .string()
    .min(2, "Chave deve ter pelo menos 2 caracteres")
    .regex(
      /^[a-z][a-z0-9_]*$/,
      "Chave deve começar com letra minúscula e conter apenas letras minúsculas, números e underscores"
    ),
  type: z.enum(["text", "number", "date", "boolean", "select", "multi_select"]),
  isRequired: z.boolean(),
  defaultValue: z.string().nullable().optional(),
  options: z.array(z.string()).nullable().optional(),
  displayOrder: z.number(),
  isActive: z.boolean(),
});

type CreateFieldFormData = z.infer<typeof createFieldSchema>;

interface CreateCustomerFieldDialogProps {
  organizationId: string;
  trigger?: React.ReactNode;
}

export function CreateCustomerFieldDialog({
  organizationId,
  trigger,
}: CreateCustomerFieldDialogProps) {
  const [open, setOpen] = useState(false);
  const createMutation = useCreateCustomerFieldMutation({ organizationId });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<CreateFieldFormData>({
    resolver: zodResolver(createFieldSchema),
    defaultValues: {
      name: "",
      key: "",
      type: "text",
      isRequired: false,
      defaultValue: null,
      options: null,
      displayOrder: 0,
      isActive: true,
    },
  });

  const fieldType = watch("type");
  const needsOptions = fieldType === "select" || fieldType === "multi_select";
  const [optionsText, setOptionsText] = useState("");

  const onSubmit = async (data: CreateFieldFormData) => {
    try {
      const options =
        needsOptions && optionsText.trim()
          ? optionsText.split("\n").filter((opt) => opt.trim())
          : null;

      await createMutation.mutateAsync({
        name: data.name,
        key: data.key,
        type: data.type as CustomerFieldType,
        isRequired: data.isRequired,
        defaultValue: data.defaultValue || null,
        options,
        displayOrder: data.displayOrder,
        isActive: data.isActive,
      });

      reset();
      setOptionsText("");
      setOpen(false);
    } catch {
      // Error is handled by the mutation
    }
  };

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen && !createMutation.isPending) {
      reset();
      setOptionsText("");
    }
    setOpen(newOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {trigger ? (
        <DialogTrigger asChild>{trigger}</DialogTrigger>
      ) : (
        <DialogTrigger asChild>
          <Button variant="primary">
            <Plus aria-hidden="true" />
            Novo campo
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className={`${dialogClass} max-w-2xl max-h-[90vh] overflow-y-auto`}>
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogHeader>
            <DialogTitle className={dialogTitleClass}>Criar campo</DialogTitle>
            <DialogDescription>
              Crie um novo campo personalizado para adicionar informações extras
              aos clientes.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">
                Nome do Campo <span className="text-de-danger">*</span>
              </Label>
              <Input
                id="name"
                placeholder="Ex: Data de Nascimento"
                {...register("name")}
                className={errors.name ? "border-destructive" : ""}
              />
              {errors.name && (
                <p className="text-sm text-de-danger">
                  {errors.name.message}
                </p>
              )}
            </div>

            <div className="grid gap-2">
              <Label htmlFor="key">
                Chave (Key) <span className="text-de-danger">*</span>
              </Label>
              <Input
                id="key"
                placeholder="Ex: birth_date"
                {...register("key")}
                className={errors.key ? "border-destructive" : ""}
              />
              {errors.key && (
                <p className="text-sm text-de-danger">{errors.key.message}</p>
              )}
              <p className="text-xs text-de-ink-muted">
                Chave única usada internamente. Deve começar com letra minúscula
                e conter apenas letras minúsculas, números e underscores.
              </p>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="type">
                Tipo <span className="text-de-danger">*</span>
              </Label>
              <Select
                value={watch("type")}
                onValueChange={(value) =>
                  setValue("type", value as CreateFieldFormData["type"])
                }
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
                <Label htmlFor="options">
                  Opções <span className="text-de-danger">*</span>
                </Label>
                <Textarea
                  className={textareaClass}
                  id="options"
                  placeholder="Uma opção por linha&#10;Ex:&#10;Opção 1&#10;Opção 2&#10;Opção 3"
                  value={optionsText}
                  onChange={(e) => setOptionsText(e.target.value)}
                  rows={5}
                />
                <p className="text-xs text-de-ink-muted">
                  Digite uma opção por linha. Essas opções aparecerão no
                  formulário de cliente.
                </p>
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
              onClick={() => handleOpenChange(false)}
              disabled={createMutation.isPending}
            >
              Cancelar
            </Button>
            <Button variant="primary" type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Criar Campo
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
