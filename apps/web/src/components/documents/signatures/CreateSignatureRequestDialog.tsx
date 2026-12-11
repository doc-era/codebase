"use client";

import { useEffect, useState, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Loader2, FileSignature, MapPin } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { InlineError } from "@/components/de";
import { SignersManager, SignerInput } from "./SignersManager";
import {
  SignaturePositionSelector,
  SignerWithPosition,
} from "./SignaturePositionSelector";
import { SignatureFlowType } from "@/types/signature";
import { useCreateSignatureRequestMutation } from "@/hooks/api/signatures/use-create-signature-request.mutation";
import { useMembersQuery } from "@/hooks/api/organizations/use-members.query";
import { useGetSignedUrl } from "@/hooks/api/storage/use-get-signed-url.query";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import type { Translate } from "@/i18n/translate";

// Color palette for signers
const SIGNER_COLORS = [
  "#3B82F6", // blue
  "#10B981", // green
  "#F59E0B", // amber
  "#EF4444", // red
  "#8B5CF6", // purple
  "#EC4899", // pink
  "#06B6D4", // cyan
  "#F97316", // orange
];

const getSignerColor = (index: number) =>
  SIGNER_COLORS[index % SIGNER_COLORS.length];

function makeCreateSignatureRequestSchema(t: Translate) {
  return z.object({
    documentVersionId: z
      .string()
      .min(1, t("signing.sender.dialogs.create.validation.versionRequired")),
    flowType: z.enum(SignatureFlowType),
    message: z.string().optional(),
    pdfPassword: z.string().optional(),
    signers: z
      .array(z.any())
      .min(1, t("signing.sender.dialogs.create.validation.signersRequired")),
  });
}

type FormData = z.infer<ReturnType<typeof makeCreateSignatureRequestSchema>>;

interface DocumentVersion {
  id: string;
  versionNumber: number;
  isPasswordProtected?: boolean;
  storageFile: {
    id: string;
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
  const t = useTranslations();
  const createSignatureRequestSchema = useMemo(
    () => makeCreateSignatureRequestSchema(t),
    [t]
  );
  const [positioningOpen, setPositioningOpen] = useState(false);
  const [selectedVersion, setSelectedVersion] = useState<string>("");

  const createMutation = useCreateSignatureRequestMutation({ organizationId });

  const {
    data: membersData,
    isLoading: isLoadingMembers,
    isError: membersFailed,
    refetch: refetchMembers,
    isRefetching: isRefetchingMembers,
  } = useMembersQuery({
    orgId: organizationId,
    limit: 100,
    isActive: true,
    enabled: open,
  });

  useEffect(() => {
    if (open && versions.length > 0) {
      setSelectedVersion(versions[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versions]);

  // Get the storage file ID for the selected version
  const selectedVersionData = versions.find((v) => v.id === selectedVersion);
  const storageFileId = selectedVersionData?.storageFile.id;

  // Get PDF URL for positioning
  const { data: fileUrlData } = useGetSignedUrl({
    storageFileId: storageFileId || "",
    enabled: !!storageFileId && positioningOpen,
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
      pdfPassword: "",
      signers: [],
    },
  });

  const flowType = watch("flowType");
  const signers = watch("signers") as SignerInput[];

  // Check if selected version is password-protected
  const isSelectedVersionProtected = selectedVersionData?.isPasswordProtected;

  useEffect(() => {
    if (open && versions.length > 0 && !watch("documentVersionId")) {
      // Select the latest version by default
      const latestVersion = versions.reduce((prev, current) =>
        current.versionNumber > prev.versionNumber ? current : prev
      );
      setValue("documentVersionId", latestVersion.id);
      setSelectedVersion(latestVersion.id);
    }
  }, [open, versions, setValue, watch]);

  useEffect(() => {
    if (!open) {
      reset();
      setPositioningOpen(false);
      setSelectedVersion("");
    }
  }, [open, reset]);

  const handleVersionChange = (versionId: string) => {
    setValue("documentVersionId", versionId);
    setSelectedVersion(versionId);
  };

  const handleOpenPositioning = () => {
    if (!selectedVersion) {
      toast.error(t("signing.sender.dialogs.create.toasts.selectVersionFirst"));
      return;
    }
    if (signers.length === 0) {
      toast.error(t("signing.sender.dialogs.create.toasts.addSignerFirst"));
      return;
    }
    setPositioningOpen(true);
  };

  // Convert signers to SignerWithPosition
  const signersWithPosition: SignerWithPosition[] = useMemo(
    () =>
      signers.map((signer, index) => ({
        id: signer.userId || signer.email, // Use userId as unique ID
        name: signer.name,
        email: signer.email,
        order: index,
        position: signer.signaturePosition,
        color: getSignerColor(index),
      })),
    [signers]
  );

  const handleConfirmPositions = (updatedSigners: SignerWithPosition[]) => {
    // Update signers with new positions
    const currentSigners = watch("signers") as SignerInput[];
    const updatedSignersWithPosition = currentSigners.map((signer, index) => {
      const updated = updatedSigners.find((s) => s.order === index);
      return updated
        ? { ...signer, signaturePosition: updated.position }
        : signer;
    });
    setValue("signers", updatedSignersWithPosition);
    setPositioningOpen(false);
  };

  // Check if all signers have positions
  const allSignersPositioned =
    signers.length > 0 && signers.every((s) => s.signaturePosition);

  const onSubmit = async (data: FormData) => {
    try {
      await createMutation.mutateAsync({
        documentVersionId: data.documentVersionId,
        flowType: data.flowType,
        signers: data.signers,
        message: data.message || undefined,
        pdfPassword: data.pdfPassword || undefined,
      });

      toast.success(t("signing.sender.dialogs.create.toasts.created"));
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
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSignature className="h-5 w-5" />
            {t("signing.sender.dialogs.create.title")}
          </DialogTitle>
          <DialogDescription>
            {t("signing.sender.dialogs.create.description")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Version Selection */}
          <div className="space-y-2">
            <Label htmlFor="documentVersionId">
              {t("signing.sender.dialogs.create.versionLabel")}
            </Label>
            <Select
              value={watch("documentVersionId")}
              onValueChange={handleVersionChange}
            >
              <SelectTrigger className="w-full">
                <SelectValue
                  placeholder={t(
                    "signing.sender.dialogs.create.versionPlaceholder"
                  )}
                />
              </SelectTrigger>
              <SelectContent>
                {versions.map((version) => (
                  <SelectItem key={version.id} value={version.id}>
                    {t("signing.sender.dialogs.versionOption", {
                      number: version.versionNumber,
                      name: version.storageFile.originalName,
                    })}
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

          {/* PDF Password (conditional) */}
          {isSelectedVersionProtected && (
            <div className="space-y-2">
              <Label htmlFor="pdfPassword">
                {t("signing.sender.dialogs.create.passwordLabel")}
              </Label>
              <Input
                id="pdfPassword"
                type="password"
                {...register("pdfPassword")}
                placeholder={t("signing.sender.dialogs.create.passwordPlaceholder")}
              />
              <p className="text-sm text-muted-foreground">
                {t("signing.sender.dialogs.create.passwordHint")}
              </p>
              {errors.pdfPassword && (
                <p className="text-sm text-destructive">
                  {errors.pdfPassword.message}
                </p>
              )}
            </div>
          )}

          {/* Flow Type */}
          <div className="space-y-2">
            <Label>{t("signing.sender.dialogs.create.flowLabel")}</Label>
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
                    <p className="font-medium">
                      {t("signing.sender.dialogs.create.flowParallel")}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {t("signing.sender.dialogs.create.flowParallelHint")}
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
                    <p className="font-medium">
                      {t("signing.sender.dialogs.create.flowSequential")}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {t("signing.sender.dialogs.create.flowSequentialHint")}
                    </p>
                  </div>
                </Label>
              </div>
            </RadioGroup>
          </div>

          {/* Signers Manager */}
          <div className="space-y-2">
            <Label>{t("signing.sender.dialogs.create.signersLabel")}</Label>
            {isLoadingMembers ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                {membersFailed && !membersData && (
                  <InlineError onRetry={refetchMembers} retrying={isRefetchingMembers}>
                    {t("signing.sender.dialogs.membersLoadError")}
                  </InlineError>
                )}
                <SignersManager
                  signers={signers}
                  onChange={(newSigners) => setValue("signers", newSigners)}
                  flowType={flowType}
                  members={members}
                  organizationId={organizationId}
                />
              </>
            )}
            {errors.signers && (
              <p className="text-sm text-destructive">
                {errors.signers.message}
              </p>
            )}
          </div>

          {/* Position Signatures Button */}
          {signers.length > 0 && (
            <div className="space-y-2">
              <Button
                type="button"
                variant={allSignersPositioned ? "secondary" : "default"}
                onClick={handleOpenPositioning}
                disabled={!selectedVersion}
                className="w-full"
              >
                <MapPin className="mr-2 h-4 w-4" />
                {allSignersPositioned
                  ? t("signing.sender.dialogs.create.positioned", {
                      count: signers.length,
                    })
                  : t("signing.sender.dialogs.position.title")}
              </Button>
              {!allSignersPositioned && (
                <p className="text-sm text-muted-foreground">
                  {t("signing.sender.dialogs.create.positionRequired")}
                </p>
              )}
            </div>
          )}

          {/* Message */}
          <div className="space-y-2">
            <Label htmlFor="message">
              {t("signing.sender.dialogs.create.messageLabel")}
            </Label>
            <Textarea
              id="message"
              {...register("message")}
              placeholder={t("signing.sender.dialogs.create.messagePlaceholder")}
              className="min-h-[80px]"
            />
          </div>

          {createMutation.isError && (
            <Alert variant="destructive">
              <AlertDescription>
                {t("signing.sender.dialogs.create.submitError")}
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
              {t("signing.sender.dialogs.cancel")}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {t("signing.sender.dialogs.create.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>

      {/* Signature Position Selector */}
      {positioningOpen && fileUrlData?.url && signers.length > 0 && (
        <SignaturePositionSelector
          open={positioningOpen}
          onOpenChange={setPositioningOpen}
          pdfUrl={fileUrlData.url}
          signers={signersWithPosition}
          onConfirm={handleConfirmPositions}
        />
      )}
    </Dialog>
  );
}
