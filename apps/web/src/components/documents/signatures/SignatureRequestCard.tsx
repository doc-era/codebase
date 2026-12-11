"use client";

import { useState } from "react";
import {
  SignatureFlowType,
  SignatureRequestListItem,
  SignedDocumentVersion,
  SignerStatus,
} from "@/types/signature";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AlertCircle, Check, Clock, Download, Eye, FileCheck, MoreHorizontal, PenLine, ShieldCheck, X, Loader2 } from "lucide-react";
import { format } from "date-fns";
import type { Locale as DateFnsLocale } from "date-fns";
import { useTranslations } from "next-intl";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { FLOW_TYPE_INLINE, REQUEST_STATUS_CARD_LABEL, REQUEST_STATUS_TONE, SIGNER_STATUS_LINE } from "@/components/signatures/status";
import { useSignatureDateTime } from "@/components/signatures/useSignatureDateTime";
import { cn } from "@/lib/utils";
import { Badge, Button, InlineError } from "@/components/de";
import { canCancelRequest, canSignRequest, formatSignatureHash } from "@/lib/signatureUtils";
import type { SignedFileState } from "@/lib/signature-polling";
import { useCancelSignatureRequestMutation } from "@/hooks/api/signatures/use-cancel-signature-request.mutation";
import { SignDocumentDialog } from "./SignDocumentDialog";
import { DocumentPreviewDialog } from "../preview/DocumentPreviewDialog";
import { useDownloadFileMutation } from "@/hooks/api/storage/use-download-file.mutation";
import { toast } from "sonner";
import { BiometricVerificationModal } from "@/components/biometric-verification";
import { useCurrentMemberQuery } from "@/hooks/api/organizations/use-current-member.query";
import { useUpdateMemberBiometricVerificationMutation } from "@/hooks/api/organizations/use-update-member-biometric-verification.mutation";
import { useProfileQuery } from "@/hooks/api/auth/profile.query";
import { ProfileModal } from "@/components/profile/ProfileModal";

interface SignatureRequestCardProps {
  request: SignatureRequestListItem;
  currentUserId: string;
  organizationId: string;
  onViewDocument?: () => void;
  signedVersion?: SignedDocumentVersion;
  signedFileState?: SignedFileState;
}

const shortDate = (iso: string, locale: DateFnsLocale) => format(new Date(iso), "P", { locale });

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return (parts.length >= 2 ? `${parts[0][0]}${parts[parts.length - 1][0]}` : name.slice(0, 2)).toUpperCase();
}

const iconButton =
  "grid size-8 shrink-0 place-items-center rounded-de-sm text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring disabled:opacity-45";

export function SignatureRequestCard({
  request,
  currentUserId,
  organizationId,
  onViewDocument,
  signedVersion,
  signedFileState,
}: SignatureRequestCardProps) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const dateTime = useSignatureDateTime();
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [showSignDialog, setShowSignDialog] = useState(false);
  const [showBiometricModal, setShowBiometricModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [previewSignedVersion, setPreviewSignedVersion] = useState<{
    storageFileId: string;
    mimeType: string;
    fileName: string;
  } | null>(null);

  const cancelMutation = useCancelSignatureRequestMutation({
    organizationId,
    requestId: request.id,
  });

  const downloadMutation = useDownloadFileMutation();

  // Fetch current member to check biometric verification status
  const {
    data: currentMember,
    isLoading: isLoadingMember,
    isError: memberFailed,
    refetch: retryMember,
    isRefetching: isRetryingMember,
  } = useCurrentMemberQuery({
      orgId: organizationId,
      enabled: !!organizationId,
    });

  const updateBiometricMutation = useUpdateMemberBiometricVerificationMutation({
    orgId: organizationId,
  });

  const canCancel = canCancelRequest(request, currentUserId);
  const signCheck = canSignRequest(request, currentUserId);

  // Fetch user profile to check CPF
  const {
    data: userProfile,
    isLoading: isLoadingProfile,
    isError: profileFailed,
    refetch: retryProfile,
    isRefetching: isRetryingProfile,
  } = useProfileQuery(signCheck.canSign && !!organizationId);

  // Without the profile or member we can't tell which step the signer is on.
  const signingInfoFailed = signCheck.canSign && (profileFailed || memberFailed);
  const retrySigningInfo = () => {
    if (profileFailed) retryProfile();
    if (memberFailed) retryMember();
  };

  // Signing requires a CPF on the profile before anything else
  const needsCPF = signCheck.canSign && !isLoadingProfile && userProfile && !userProfile.cpf;
  const hasCPF = !isLoadingProfile && !!userProfile?.cpf;

  // Check if member needs biometric verification
  const needsBiometricVerification =
    signCheck.canSign &&
    hasCPF &&
    !isLoadingMember &&
    currentMember &&
    !currentMember.biometricVerificationId;

  const handleCancel = async () => {
    if (!cancelReason.trim()) {
      toast.error(t("signing.sender.card.toasts.cancelReasonRequired"));
      return;
    }

    try {
      await cancelMutation.mutateAsync({
        reason: cancelReason,
      });
      toast.success(t("signing.sender.card.toasts.cancelled"));
      setShowCancelDialog(false);
      setCancelReason("");
    } catch (error) {
      console.error("Failed to cancel signature request:", error);
    }
  };

  const handleDownloadSignedVersion = async (
    storageFileId: string,
    fileName: string
  ) => {
    try {
      const downloadData = await downloadMutation.mutateAsync(storageFileId);

      const link = document.createElement("a");
      link.href = downloadData.url;
      link.download = fileName;
      link.target = "_blank";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error("Failed to download file:", error);
      toast.error(t("signing.sender.card.toasts.downloadError"));
    }
  };

  const handleBiometricSuccess = async (verificationId: string) => {
    if (!currentMember?.id) {
      toast.error(t("signing.sender.card.toasts.memberNotFound"));
      return;
    }

    try {
      await updateBiometricMutation.mutateAsync({
        memberId: currentMember.id,
        biometricVerificationId: verificationId,
      });
      toast.success(t("signing.sender.card.toasts.identityValidated"));
      setShowBiometricModal(false);
    } catch (error) {
      console.error("Failed to update member biometric verification:", error);
      toast.error(t("signing.sender.card.toasts.biometricError"));
    }
  };

  const signers = [...request.signers].sort((a, b) => a.order - b.order);
  const signedCount = signers.filter((s) => s.status === SignerStatus.SIGNED).length;
  const sequential = request.flowType === SignatureFlowType.SEQUENTIAL;
  // In a sequential flow only the first pending signer can sign right now.
  const currentTurnId = sequential ? signers.find((s) => s.status === SignerStatus.PENDING)?.id : undefined;
  const requester = `${request.requestedBy.firstName} ${request.requestedBy.lastName}`;
  const canSignNow = signCheck.canSign && hasCPF && !isLoadingMember && !!currentMember?.biometricVerificationId;
  const signedFileName = signedVersion ? `${t("signing.sender.download.signedPrefix")}-${signedVersion.id}.pdf` : "";

  const metaLine = t.rich("signing.sender.card.meta", {
    version: request.version.versionNumber,
    flow: t(FLOW_TYPE_INLINE[request.flowType]),
    requester,
    date: shortDate(request.createdAt, dateLocale),
    d: (chunks) => <span title={dateTime(request.createdAt)}>{chunks}</span>,
  });

  return (
    <>
      <article className="flex flex-col gap-3 rounded-de-md border border-de-border bg-de-surface p-3.5">
        {/* Status line */}
        <div className="flex items-start gap-2">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Badge tone={REQUEST_STATUS_TONE[request.status] ?? "neutral"}>
                {REQUEST_STATUS_CARD_LABEL[request.status] ? t(REQUEST_STATUS_CARD_LABEL[request.status]) : request.status}
              </Badge>
              <span className="text-xs text-de-ink-muted tabular-nums">
                {t("signing.sender.card.progress", { signed: signedCount, total: signers.length })}
              </span>
            </div>
            <p className="m-0 text-xs leading-4 text-de-ink-subtle">
              {metaLine}
            </p>
          </div>

          {(onViewDocument || canCancel) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" aria-label={t("signing.sender.card.menuAria")} className={iconButton}>
                  <MoreHorizontal className="size-4" strokeWidth={1.75} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52 font-de-sans">
                {onViewDocument && (
                  <DropdownMenuItem onClick={onViewDocument}>
                    <Eye className="mr-2 size-4" />
                    {t("signing.sender.card.viewSent")}
                  </DropdownMenuItem>
                )}
                {canCancel && (
                  <DropdownMenuItem
                    className="text-de-danger focus:text-de-danger"
                    disabled={cancelMutation.isPending}
                    onClick={() => setShowCancelDialog(true)}
                  >
                    <X className="mr-2 size-4" />
                    {t("signing.sender.card.cancel")}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {/* Signers */}
        <ol className="m-0 flex list-none flex-col gap-2 p-0" aria-label={t("signing.sender.card.signersAria")}>
          {signers.map((signer, i) => {
            const signed = signer.status === SignerStatus.SIGNED;
            const declined = signer.status === SignerStatus.DECLINED;
            const isTurn = signer.id === currentTurnId;
            return (
              <li key={signer.id} className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className={cn(
                    "relative grid size-7 shrink-0 place-items-center rounded-full text-[11px] font-semibold",
                    signed
                      ? "bg-de-success-soft text-de-success"
                      : declined
                        ? "bg-de-danger-soft text-de-danger"
                        : "bg-de-surface-sunken text-de-ink-muted",
                    isTurn && "ring-2 ring-de-focus-ring ring-offset-1 ring-offset-de-surface"
                  )}
                >
                  {sequential ? i + 1 : initials(signer.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="m-0 truncate text-[13px] leading-5 font-medium" title={signer.email}>
                    {signer.name}
                    {signer.isExternal && <span className="ml-1.5 text-xs font-normal text-de-ink-subtle">{t("signing.sender.card.external")}</span>}
                  </p>
                  {declined && signer.declineReason && (
                    <p className="m-0 truncate text-xs text-de-ink-subtle" title={signer.declineReason}>
                      “{signer.declineReason}”
                    </p>
                  )}
                </div>
                <span
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1 text-xs whitespace-nowrap",
                    signed ? "text-de-success" : declined ? "text-de-danger" : isTurn ? "text-de-ink" : "text-de-ink-subtle"
                  )}
                  title={signed && signer.signedAt ? dateTime(signer.signedAt) : undefined}
                >
                  {signed ? (
                    <>
                      <Check className="size-3.5" aria-hidden="true" />
                      {signer.signedAt ? shortDate(signer.signedAt, dateLocale) : t(SIGNER_STATUS_LINE[SignerStatus.SIGNED])}
                    </>
                  ) : declined ? (
                    <>
                      <X className="size-3.5" aria-hidden="true" />
                      {t(SIGNER_STATUS_LINE[SignerStatus.DECLINED])}
                    </>
                  ) : (
                    <>
                      <Clock className="size-3.5" aria-hidden="true" />
                      {isTurn ? t("signing.sender.card.turn") : t(SIGNER_STATUS_LINE[SignerStatus.PENDING])}
                    </>
                  )}
                </span>
              </li>
            );
          })}
        </ol>

        {request.message && (
          <p className="m-0 border-l-2 border-de-border-strong pl-2.5 text-[13px] text-de-ink-muted">{request.message}</p>
        )}

        {/* Signed copy */}
        {signedFileState && (
          <div role="status" className="flex items-center gap-2.5 rounded-de-sm bg-de-surface-sunken px-2.5 py-2">
            {signedFileState === "generating" ? (
              <Loader2 className="size-4 shrink-0 animate-spin text-de-ink-muted" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <AlertCircle className="size-4 shrink-0 text-de-ink-muted" strokeWidth={1.75} aria-hidden="true" />
            )}
            <p className="m-0 text-[13px] leading-5 text-de-ink-muted">
              {signedFileState === "generating"
                ? t("signing.sender.card.generating")
                : t("signing.sender.card.unavailable")}
            </p>
          </div>
        )}
        {signedVersion && (
          <div className="flex items-center gap-2.5 rounded-de-sm bg-de-success-soft/60 px-2.5 py-2">
            <FileCheck className="size-4 shrink-0 text-de-success" strokeWidth={1.75} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="m-0 text-[13px] leading-5 font-medium">{t("signing.sender.card.signedTitle")}</p>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <p className="m-0 cursor-help truncate text-xs text-de-ink-muted">
                      {request.completedAt ? `${t("signing.sender.card.completedOn", { date: shortDate(request.completedAt, dateLocale) })} · ` : ""}
                      <span className="font-de-mono">{formatSignatureHash(signedVersion.documentHash)}</span>
                    </p>
                  </TooltipTrigger>
                  <TooltipContent>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold">{t("signing.sender.card.hashTitle", { algorithm: signedVersion.hashAlgorithm })}</p>
                      <p className="max-w-[300px] font-mono text-xs break-all">{signedVersion.documentHash}</p>
                    </div>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <button
              type="button"
              aria-label={t("signing.sender.card.viewSignedAria")}
              title={t("signing.sender.card.viewTitle")}
              className={iconButton}
              onClick={() =>
                setPreviewSignedVersion({
                  storageFileId: signedVersion.storageFileId,
                  mimeType: "application/pdf",
                  fileName: signedFileName,
                })
              }
            >
              <Eye className="size-4" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              aria-label={t("signing.sender.card.downloadAria")}
              title={t("signing.sender.card.downloadTitle")}
              className={iconButton}
              disabled={downloadMutation.isPending}
              onClick={() => handleDownloadSignedVersion(signedVersion.storageFileId, signedFileName)}
            >
              <Download className="size-4" strokeWidth={1.75} />
            </button>
          </div>
        )}

        {/* The one thing the viewer may need to do */}
        {signingInfoFailed && (
          <InlineError onRetry={retrySigningInfo} retrying={isRetryingProfile || isRetryingMember}>
            {t("signing.sender.card.verifyError")}
          </InlineError>
        )}
        {needsCPF && (
          <div className="flex flex-col gap-2 rounded-de-sm bg-de-brand-soft px-3 py-2.5">
            <p className="m-0 text-[13px] text-de-brand-ink">
              {t("signing.sender.card.needsCpf")}
            </p>
            <Button size="sm" variant="primary" className="self-start" onClick={() => setShowProfileModal(true)}>
              <AlertCircle strokeWidth={1.75} aria-hidden="true" />
              {t("signing.sender.card.registerCpf")}
            </Button>
          </div>
        )}
        {needsBiometricVerification && (
          <div className="flex flex-col gap-2 rounded-de-sm bg-de-brand-soft px-3 py-2.5">
            <p className="m-0 text-[13px] text-de-brand-ink">
              {t("signing.sender.card.needsIdentity")}
            </p>
            <Button
              size="sm"
              variant="primary"
              className="self-start"
              onClick={() => setShowBiometricModal(true)}
              disabled={isLoadingMember || !currentMember}
            >
              <ShieldCheck strokeWidth={1.75} aria-hidden="true" />
              {t("signing.sender.card.validateIdentity")}
            </Button>
          </div>
        )}
        {canSignNow && (
          <Button size="sm" variant="primary" className="self-start" onClick={() => setShowSignDialog(true)}>
            <PenLine strokeWidth={1.75} aria-hidden="true" />
            {t("signing.sender.card.sign")}
          </Button>
        )}
      </article>

      {signCheck.canSign && signCheck.signerId && (
        <SignDocumentDialog
          open={showSignDialog}
          onOpenChange={setShowSignDialog}
          organizationId={organizationId}
          signatureRequestId={request.id}
          signerId={signCheck.signerId}
          documentName={request.document.name}
        />
      )}

      <AlertDialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <AlertDialogContent className="font-de-sans">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("signing.sender.card.cancelDialog.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("signing.sender.card.cancelDialog.description")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <Label htmlFor={`cancel-reason-${request.id}`}>{t("signing.sender.card.cancelDialog.reasonLabel")}</Label>
            <Textarea
              id={`cancel-reason-${request.id}`}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder={t("signing.sender.card.cancelDialog.reasonPlaceholder")}
              className="min-h-[80px]"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("signing.sender.card.cancelDialog.back")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCancel}
              disabled={!cancelReason.trim() || cancelMutation.isPending}
              className="bg-destructive hover:bg-destructive/90"
            >
              {t("signing.sender.card.cancelDialog.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {previewSignedVersion && (
        <DocumentPreviewDialog
          open={!!previewSignedVersion}
          onOpenChange={(open) => !open && setPreviewSignedVersion(null)}
          storageFileId={previewSignedVersion.storageFileId}
          mimeType={previewSignedVersion.mimeType}
          fileName={previewSignedVersion.fileName}
        />
      )}

      <BiometricVerificationModal
        open={showBiometricModal}
        onOpenChange={setShowBiometricModal}
        onSuccess={handleBiometricSuccess}
        organizationId={organizationId}
      />
      <ProfileModal
        open={showProfileModal}
        onOpenChange={setShowProfileModal}
      />
    </>
  );
}
