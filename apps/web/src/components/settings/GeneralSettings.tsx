"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2 } from "lucide-react";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useUpdateOrganizationMutation } from "@/hooks/api/organizations/use-update-organization.mutation";
import {
  isValidDocument,
  maskDocument,
  formatDocument,
} from "@/lib/validators/document";
import { useState, useEffect } from "react";

const schema = z.object({
  name: z
    .string()
    .min(2, "Nome deve ter pelo menos 2 caracteres")
    .max(100, "Nome deve ter no máximo 100 caracteres"),
  legalName: z
    .string()
    .max(200, "Razão social deve ter no máximo 200 caracteres")
    .optional()
    .or(z.literal("")),
  document: z
    .string()
    .refine((val) => !val || isValidDocument(val), {
      message: "CPF ou CNPJ inválido",
    })
    .optional()
    .or(z.literal("")),
});

type FormData = z.infer<typeof schema>;

export function GeneralSettings() {
  const { currentOrganization } = useOrganization();
  const [documentValue, setDocumentValue] = useState("");

  const updateMutation = useUpdateOrganizationMutation(
    currentOrganization?.id || ""
  );

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isDirty },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: currentOrganization?.name || "",
      legalName: currentOrganization?.legalName || "",
      document: "",
    },
  });

  // Initialize document field with formatted value
  useEffect(() => {
    if (currentOrganization?.document) {
      const formatted = formatDocument(currentOrganization.document);
      setDocumentValue(formatted);
      setValue("document", formatted);
    }
  }, [currentOrganization?.document, setValue]);

  const handleDocumentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const masked = maskDocument(e.target.value);
    setDocumentValue(masked);
    setValue("document", masked, { shouldValidate: true, shouldDirty: true });
  };

  const onSubmit = (data: FormData) => {
    const submitData = {
      name: data.name,
      legalName: data.legalName || undefined,
      document: data.document || undefined,
    };

    updateMutation.mutate(submitData);
  };

  return (
    <div className="space-y-4 @[600px]:space-y-6 min-w-0 overflow-x-hidden">
      {/* Header */}
      <div className="relative overflow-hidden rounded-lg border bg-gradient-to-br from-card via-card to-muted/20 p-4 sm:p-6 shadow-sm">
        {/* Gradiente sutil de fundo */}
        <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5 opacity-50" />
        
        <div className="relative space-y-1 sm:space-y-2">
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight">
            <span className="bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text text-transparent">
              Configurações Gerais
            </span>
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Gerencie as informações básicas da sua organização
          </p>
        </div>
      </div>

      <Card variant="elevated">
        <CardHeader>
          <CardTitle>Detalhes da Organização</CardTitle>
          <CardDescription>
            Atualize o nome e informações da sua organização
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 sm:space-y-6">
            <div className="space-y-2">
              <Label htmlFor="orgName" className="text-sm font-medium">
                Nome da Organização
              </Label>
              <Input
                id="orgName"
                placeholder="Minha Organização"
                className="transition-all duration-200"
                {...register("name")}
              />
              {errors.name && (
                <Alert variant="destructive" className="mt-2">
                  <AlertDescription>{errors.name.message}</AlertDescription>
                </Alert>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="legalName" className="text-sm font-medium">
                Razão Social{" "}
                <span className="text-muted-foreground font-normal">(opcional)</span>
              </Label>
              <Input
                id="legalName"
                placeholder="Razão social da empresa"
                className="transition-all duration-200"
                {...register("legalName")}
              />
              {errors.legalName && (
                <Alert variant="destructive" className="mt-2">
                  <AlertDescription>
                    {errors.legalName.message}
                  </AlertDescription>
                </Alert>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="document" className="text-sm font-medium">
                CPF/CNPJ{" "}
                <span className="text-muted-foreground font-normal">(opcional)</span>
              </Label>
              <Input
                id="document"
                placeholder="000.000.000-00 ou 00.000.000/0000-00"
                value={documentValue}
                onChange={handleDocumentChange}
                maxLength={18}
                className="transition-all duration-200"
              />
              {errors.document && (
                <Alert variant="destructive" className="mt-2">
                  <AlertDescription>{errors.document.message}</AlertDescription>
                </Alert>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="orgId" className="text-sm font-medium">
                ID da Organização
              </Label>
              <Input
                id="orgId"
                value={currentOrganization?.id}
                disabled
                className="text-muted-foreground transition-all duration-200"
              />
            </div>
            <Button
              type="submit"
              disabled={updateMutation.isPending || !isDirty}
              className="shadow-sm transition-all duration-200 hover:shadow-md"
            >
              {updateMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                "Salvar Alterações"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
