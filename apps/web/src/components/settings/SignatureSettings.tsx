"use client";

import { useOrganization } from "@/contexts/OrganizationContext";
import { useCurrentMemberQuery } from "@/hooks/api/organizations/use-current-member.query";
import { useMemberSignatureImagesQuery } from "@/hooks/api/signatures/use-member-signature-images.query";
import { useCreateSignatureImageMutation } from "@/hooks/api/signatures/use-create-signature-image.mutation";
import { useSetActiveSignatureImageMutation } from "@/hooks/api/signatures/use-set-active-signature-image.mutation";
import { useDeleteSignatureImageMutation } from "@/hooks/api/signatures/use-delete-signature-image.mutation";
import { Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CreateSignatureCard } from "./signatures/CreateSignatureCard";
import { SignaturesList } from "./signatures/SignaturesList";

export function SignatureSettings() {
  const { currentOrganization } = useOrganization();
  const orgId = currentOrganization?.id || "";

  const { data: currentMember, isLoading: isLoadingMember } =
    useCurrentMemberQuery({ orgId });

  const { data: signatureImages = [], isLoading: isLoadingImages } =
    useMemberSignatureImagesQuery({
      orgId,
      memberId: currentMember?.id || "",
      enabled: !!currentMember?.id,
    });

  const createMutation = useCreateSignatureImageMutation();
  const setActiveMutation = useSetActiveSignatureImageMutation();
  const deleteMutation = useDeleteSignatureImageMutation();

  const handleCreateTextSignature = async (data: {
    name: string;
    font: string;
  }) => {
    if (!currentMember?.id) return;
    await createMutation.mutateAsync({
      orgId,
      memberId: currentMember.id,
      type: "text",
      textData: data,
    });
  };

  const handleCreateUploadSignature = async (file: File) => {
    if (!currentMember?.id) return;
    await createMutation.mutateAsync({
      orgId,
      memberId: currentMember.id,
      type: "upload",
      imageFile: file,
    });
  };

  const handleCreateDrawSignature = async (drawData: string) => {
    if (!currentMember?.id) return;
    await createMutation.mutateAsync({
      orgId,
      memberId: currentMember.id,
      type: "draw",
      drawData,
    });
  };

  const handleSetActive = async (signatureImageId: string) => {
    if (!currentMember?.id) return;
    await setActiveMutation.mutateAsync({
      orgId,
      memberId: currentMember.id,
      signatureImageId,
    });
  };

  const handleDelete = async (signatureImageId: string) => {
    if (!currentMember?.id) return;
    if (confirm("Tem certeza que deseja deletar esta assinatura?")) {
      await deleteMutation.mutateAsync({
        orgId,
        memberId: currentMember.id,
        signatureImageId,
      });
    }
  };

  if (isLoadingMember) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!currentMember) {
    return (
      <Alert>
        <AlertDescription>
          Não foi possível carregar suas informações de membro.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative overflow-hidden rounded-lg border bg-gradient-to-br from-card via-card to-muted/20 p-4 sm:p-6 shadow-sm">
        <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5 opacity-50" />
        <div className="relative space-y-1 sm:space-y-2">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight">
            <span className="bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text text-transparent">
              Assinaturas Personalizadas
            </span>
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Configure sua assinatura personalizada usando texto, upload de
            imagem ou desenho
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <CreateSignatureCard
          onCreateText={handleCreateTextSignature}
          onCreateUpload={handleCreateUploadSignature}
          onCreateDraw={handleCreateDrawSignature}
          isCreating={createMutation.isPending}
        />

        <SignaturesList
          signatures={signatureImages}
          isLoading={isLoadingImages}
          onSetActive={handleSetActive}
          onDelete={handleDelete}
          isSettingActive={setActiveMutation.isPending}
          isDeleting={deleteMutation.isPending}
        />
      </div>
    </div>
  );
}
