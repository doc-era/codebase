"use client";

import { useOrganization } from "@/contexts/OrganizationContext";
import { useCurrentMemberQuery } from "@/hooks/api/organizations/use-current-member.query";
import { useMemberSignatureImagesQuery } from "@/hooks/api/signatures/use-member-signature-images.query";
import { useCreateSignatureImageMutation } from "@/hooks/api/signatures/use-create-signature-image.mutation";
import { useSetActiveSignatureImageMutation } from "@/hooks/api/signatures/use-set-active-signature-image.mutation";
import { useDeleteSignatureImageMutation } from "@/hooks/api/signatures/use-delete-signature-image.mutation";
import { PanelError, SkeletonLine } from "@/components/de";
import { CreateSignatureCard } from "./signatures/CreateSignatureCard";
import { SignaturesList } from "./signatures/SignaturesList";
import { SettingsHeader } from "./SettingsSection";

export function SignatureSettings() {
  const { currentOrganization } = useOrganization();
  const orgId = currentOrganization?.id || "";

  const {
    data: currentMember,
    isLoading: isLoadingMember,
    isError: memberFailed,
    refetch: retryMember,
    isRefetching: isRetryingMember,
  } = useCurrentMemberQuery({ orgId });

  const {
    data: signatureImages = [],
    isLoading: isLoadingImages,
    isError: imagesFailed,
    refetch: retryImages,
    isRefetching: isRetryingImages,
  } = useMemberSignatureImagesQuery({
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
      <div className="flex flex-col gap-5" aria-busy="true" aria-label="Carregando">
        <SkeletonLine className="h-12 w-full max-w-[420px]" />
        <SkeletonLine className="h-64 w-full" />
      </div>
    );
  }

  if (!currentMember) {
    return (
      <PanelError
        title="Não foi possível carregar suas informações de membro"
        onRetry={memberFailed ? retryMember : undefined}
        retrying={isRetryingMember}
        className="rounded-de-lg border border-de-border bg-de-surface"
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <SettingsHeader
        title="Minha assinatura"
        description="Aparece nos documentos que você assina pelo Doc Era. Desenhe, digite seu nome ou envie uma imagem. Só você vê e usa estas assinaturas."
      />

      <div className="grid gap-5 xl:grid-cols-2">
        <CreateSignatureCard
          onCreateText={handleCreateTextSignature}
          onCreateUpload={handleCreateUploadSignature}
          onCreateDraw={handleCreateDrawSignature}
          isCreating={createMutation.isPending}
        />

        {imagesFailed ? (
          <PanelError
            title="Não foi possível carregar suas assinaturas"
            onRetry={retryImages}
            retrying={isRetryingImages}
            className="rounded-de-lg border border-de-border bg-de-surface"
          />
        ) : (
          <SignaturesList
            signatures={signatureImages}
            isLoading={isLoadingImages}
            onSetActive={handleSetActive}
            onDelete={handleDelete}
            isSettingActive={setActiveMutation.isPending}
            isDeleting={deleteMutation.isPending}
          />
        )}
      </div>
    </div>
  );
}
