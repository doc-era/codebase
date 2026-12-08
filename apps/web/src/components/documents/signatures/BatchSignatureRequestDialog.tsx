"use client";

import { useEffect, useState } from "react";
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
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { SignersManager, SignerInput } from "./SignersManager";
import { DocumentSelector } from "./DocumentSelector";
import { SignatureFlowType, BatchDocument } from "@/types/signature";
import { useCreateSignatureBatchMutation } from "@/hooks/api/signatures/use-create-signature-batch.mutation";
import { useMembersQuery } from "@/hooks/api/organizations/use-members.query";
import { InlineError } from "@/components/de";

const batchSignatureRequestSchema = z.object({
  flowType: z.enum([SignatureFlowType.PARALLEL, SignatureFlowType.SEQUENTIAL]),
  message: z.string().optional(),
  expiresAt: z.string().optional(),
  signers: z.array(z.any()).min(1, "Adicione pelo menos um assinante"),
});

type FormData = z.infer<typeof batchSignatureRequestSchema>;

interface BatchSignatureRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
}

export function BatchSignatureRequestDialog({
  open,
  onOpenChange,
  organizationId,
}: BatchSignatureRequestDialogProps) {
  const [selectedDocuments, setSelectedDocuments] = useState<BatchDocument[]>(
    []
  );

  const createMutation = useCreateSignatureBatchMutation({ organizationId });

  const {
    data: membersData,
    isError: membersFailed,
    refetch: retryMembers,
    isRefetching: isRetryingMembers,
  } = useMembersQuery({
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
    resolver: zodResolver(batchSignatureRequestSchema),
    defaultValues: {
      flowType: SignatureFlowType.PARALLEL,
      message: "",
      expiresAt: "",
      signers: [],
    },
  });

  const flowType = watch("flowType");
  const signers = watch("signers") as SignerInput[];

  useEffect(() => {
    if (open) {
      reset();
      setSelectedDocuments([]);
    }
  }, [open, reset]);

  const onSubmit = async (data: FormData) => {
    if (selectedDocuments.length === 0) {
      return;
    }

    try {
      await createMutation.mutateAsync({
        documents: selectedDocuments.map((doc) => ({
          documentId: doc.documentId,
          documentVersionId: doc.documentVersionId,
          pdfPassword: doc.pdfPassword,
        })),
        flowType: data.flowType,
        signers: data.signers.map((signer) => ({
          userId: signer.userId,
          email: signer.email,
          name: signer.name,
          isExternal: signer.isExternal,
          order: signer.order,
          // No signaturePosition for batch signatures
        })),
        message: data.message,
        expiresAt: data.expiresAt || undefined,
      });

      onOpenChange(false);
      reset();
      setSelectedDocuments([]);
    } catch (error) {
      // Error is handled by the mutation's onError
      console.error("Failed to create signature batch:", error);
    }
  };

  const members = membersData?.data || [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSignature className="h-5 w-5" />
            Nova Solicitação de Assinatura em Lote
          </DialogTitle>
          <DialogDescription>
            Crie solicitações de assinatura para múltiplos documentos com os
            mesmos assinantes
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Section 1: Document Selection */}
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-medium">1. Selecionar Documentos</h3>
              <p className="text-xs text-muted-foreground">
                Busque e selecione os documentos que deseja incluir no lote
              </p>
            </div>

            <DocumentSelector
              organizationId={organizationId}
              selectedDocuments={selectedDocuments}
              onSelectionChange={setSelectedDocuments}
            />

            {selectedDocuments.length === 0 && (
              <p className="text-sm text-destructive">
                Selecione pelo menos um documento
              </p>
            )}
          </div>

          <Separator />

          {/* Section 2: Signers Configuration */}
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-medium">2. Configurar Assinantes</h3>
              <p className="text-xs text-muted-foreground">
                Adicione os assinantes que assinarão todos os documentos
                selecionados. Assinaturas em lote aparecem apenas na página de
                validação.
              </p>
            </div>

            {membersFailed && (
              <InlineError onRetry={retryMembers} retrying={isRetryingMembers}>
                Não foi possível carregar os membros da organização.
              </InlineError>
            )}

            <SignersManager
              members={members}
              signers={signers}
              onChange={(newSigners) => setValue("signers", newSigners)}
              flowType={flowType}
            />

            {errors.signers && (
              <p className="text-sm text-destructive">
                {errors.signers.message}
              </p>
            )}
          </div>

          <Separator />

          {/* Section 3: Flow Type */}
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-medium">3. Tipo de Fluxo</h3>
              <p className="text-xs text-muted-foreground">
                Defina a ordem de assinatura
              </p>
            </div>

            <RadioGroup
              value={flowType}
              onValueChange={(value) =>
                setValue("flowType", value as SignatureFlowType)
              }
              className="space-y-2"
            >
              <div className="flex items-start space-x-3 space-y-0">
                <RadioGroupItem
                  value={SignatureFlowType.PARALLEL}
                  id="parallel"
                />
                <div className="space-y-1">
                  <Label htmlFor="parallel" className="font-medium">
                    Paralelo
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Todos os assinantes podem assinar ao mesmo tempo
                  </p>
                </div>
              </div>

              <div className="flex items-start space-x-3 space-y-0">
                <RadioGroupItem
                  value={SignatureFlowType.SEQUENTIAL}
                  id="sequential"
                />
                <div className="space-y-1">
                  <Label htmlFor="sequential" className="font-medium">
                    Sequencial
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Assinantes devem assinar em ordem específica
                  </p>
                </div>
              </div>
            </RadioGroup>
          </div>

          <Separator />

          {/* Section 4: Optional Settings */}
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-medium">
                4. Configurações Opcionais
              </h3>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="message">Mensagem para os Assinantes</Label>
                <Textarea
                  id="message"
                  placeholder="Adicione uma mensagem opcional..."
                  {...register("message")}
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="expiresAt">Data de Expiração</Label>
                <Input
                  id="expiresAt"
                  type="datetime-local"
                  {...register("expiresAt")}
                />
                <p className="text-xs text-muted-foreground">
                  Opcional: Defina quando as solicitações expiram
                </p>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={
                isSubmitting ||
                selectedDocuments.length === 0 ||
                signers.length === 0
              }
            >
              {isSubmitting && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Criar Lote de Assinaturas
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
