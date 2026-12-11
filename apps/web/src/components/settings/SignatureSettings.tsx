"use client";

import { useTranslations } from "next-intl";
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
  const t = useTranslations();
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
    if (confirm(t("signing.sender.mySignature.confirmDelete"))) {
      await deleteMutation.mutateAsync({
        orgId,
        memberId: currentMember.id,
        signatureImageId,
      });
    }
  };

  if (isLoadingMember) {
    return (
      <div className="flex flex-col gap-5" aria-busy="true" aria-label={t("signing.sender.mySignature.loading")}>
        <SkeletonLine className="h-12 w-full max-w-[420px]" />
        <SkeletonLine className="h-64 w-full" />
      </div>
    );
  }

  if (!currentMember) {
    return (
      <PanelError
        title={t("signing.sender.mySignature.memberLoadError")}
        onRetry={memberFailed ? retryMember : undefined}
        retrying={isRetryingMember}
        className="rounded-de-lg border border-de-border bg-de-surface"
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <SettingsHeader
        title={t("signing.sender.mySignature.title")}
        description={t("signing.sender.mySignature.description")}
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
            title={t("signing.sender.mySignature.imagesLoadError")}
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
