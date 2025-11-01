"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Loader2, FileSignature } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { SignersManager, SignerInput } from "./SignersManager";
import { SignatureFlowType } from "@/types/signature";
import { useCreateSignatureRequestMutation } from "@/hooks/api/signatures/use-create-signature-request.mutation";
import { useMembersQuery } from "@/hooks/api/organizations/use-members.query";
import { toast } from "sonner";

const createSignatureRequestSchema = z.object({
  documentVersionId: z.string().min(1, "Selecione uma versão do documento"),
  flowType: z.nativeEnum(SignatureFlowType),
  message: z.string().optional(),
  signers: z.array(z.any()).min(1, "Adicione pelo menos um assinante"),
});

type FormData = z.infer<typeof createSignatureRequestSchema>;

interface DocumentVersion {
  id: string;
  versionNumber: number;
  storageFile: {
    originalName: string;
  };
}

interface CreateSignatureRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentId: string;
  organizationId: string;
  versions: DocumentVersion[];
}

export function CreateSignatureRequestDialog({
  open,
  onOpenChange,
  documentId: _documentId,
  organizationId,
  versions,
}: CreateSignatureRequestDialogProps) {
  const createMutation = useCreateSignatureRequestMutation({ organizationId });

  const { data: membersData, isLoading: isLoadingMembers } = useMembersQuery({
    orgId: organizationId,
    limit: 100,
    isActive: true,
    enabled: open,
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
    watch,
    setValue,
  } = useForm<FormData>({
    resolver: zodResolver(createSignatureRequestSchema),
    defaultValues: {
      documentVersionId: "",
      flowType: SignatureFlowType.PARALLEL,
      message: "",
      signers: [],
    },
  });

  const flowType = watch("flowType");
  const signers = watch("signers") as SignerInput[];

  useEffect(() => {
    if (open && versions.length > 0 && !watch("documentVersionId")) {
      // Select the latest version by default
      const latestVersion = versions.reduce((prev, current) =>
        current.versionNumber > prev.versionNumber ? current : prev
      );
      setValue("documentVersionId", latestVersion.id);
    }
  }, [open, versions, setValue, watch]);

  useEffect(() => {
    if (!open) {
      reset();
    }
  }, [open, reset]);

  const onSubmit = async (data: FormData) => {
    try {
      await createMutation.mutateAsync({
        documentVersionId: data.documentVersionId,
        flowType: data.flowType,
        signers: data.signers,
        message: data.message || undefined,
      });

      toast.success("Solicitação de assinatura criada com sucesso!");
      onOpenChange(false);
      reset();
    } catch (error) {
      // Error is already handled by the mutation's onError
      console.error("Failed to create signature request:", error);
    }
  };

  const members = membersData?.data || [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSignature className="h-5 w-5" />
            Nova Solicitação de Assinatura
          </DialogTitle>
          <DialogDescription>
            Selecione a versão do documento e adicione os assinantes
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Version Selection */}
          <div className="space-y-2">
            <Label htmlFor="documentVersionId">Versão do Documento</Label>
            <Select
              value={watch("documentVersionId")}
              onValueChange={(value) => setValue("documentVersionId", value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecione uma versão" />
              </SelectTrigger>
              <SelectContent>
                {versions.map((version) => (
                  <SelectItem key={version.id} value={version.id}>
                    Versão {version.versionNumber} -{" "}
                    {version.storageFile.originalName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.documentVersionId && (
              <p className="text-sm text-destructive">
                {errors.documentVersionId.message}
              </p>
            )}
          </div>

          {/* Flow Type */}
          <div className="space-y-2">
            <Label>Tipo de Fluxo</Label>
            <RadioGroup
              value={flowType}
              onValueChange={(value) =>
                setValue("flowType", value as SignatureFlowType)
              }
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem
                  value={SignatureFlowType.PARALLEL}
                  id="parallel"
                />
                <Label
                  htmlFor="parallel"
                  className="font-normal cursor-pointer"
                >
                  <div>
                    <p className="font-medium">Paralelo</p>
                    <p className="text-sm text-muted-foreground">
                      Todos os assinantes podem assinar ao mesmo tempo, em
                      qualquer ordem
                    </p>
                  </div>
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem
                  value={SignatureFlowType.SEQUENTIAL}
                  id="sequential"
                />
                <Label
                  htmlFor="sequential"
                  className="font-normal cursor-pointer"
                >
                  <div>
                    <p className="font-medium">Sequencial</p>
                    <p className="text-sm text-muted-foreground">
                      Os assinantes devem assinar na ordem especificada
                    </p>
                  </div>
                </Label>
              </div>
            </RadioGroup>
          </div>

          {/* Signers Manager */}
          <div className="space-y-2">
            <Label>Assinantes</Label>
            {isLoadingMembers ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <SignersManager
                signers={signers}
                onChange={(newSigners) => setValue("signers", newSigners)}
                flowType={flowType}
                members={members}
              />
            )}
            {errors.signers && (
              <p className="text-sm text-destructive">
                {errors.signers.message}
              </p>
            )}
          </div>

          {/* Message */}
          <div className="space-y-2">
            <Label htmlFor="message">Mensagem (opcional)</Label>
            <Textarea
              id="message"
              {...register("message")}
              placeholder="Adicione uma mensagem para os assinantes..."
              className="min-h-[80px]"
            />
          </div>

          {createMutation.isError && (
            <Alert variant="destructive">
              <AlertDescription>
                Erro ao criar solicitação de assinatura. Tente novamente.
              </AlertDescription>
            </Alert>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Criar Solicitação
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
