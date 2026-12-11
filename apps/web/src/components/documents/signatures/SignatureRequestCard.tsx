"use client";

import { useState } from "react";
import {
  SignatureFlowType,
  SignatureRequestListItem,
  SignatureRequestStatus,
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
import { useDateFnsLocale } from "@/i18n/date-locale";
import { cn } from "@/lib/utils";
import { Badge, Button, InlineError, type BadgeTone } from "@/components/de";
import { canCancelRequest, canSignRequest, formatSignatureHash, getSignatureStatusLabel } from "@/lib/signatureUtils";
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

const STATUS_TONE: Record<SignatureRequestStatus, BadgeTone> = {
  [SignatureRequestStatus.PENDING]: "warning",
  [SignatureRequestStatus.IN_PROGRESS]: "info",
  [SignatureRequestStatus.COMPLETED]: "success",
  [SignatureRequestStatus.CANCELLED]: "neutral",
  [SignatureRequestStatus.EXPIRED]: "danger",
};

const dateTime = (iso: string, locale: DateFnsLocale) => format(new Date(iso), "dd/MM/yyyy 'às' HH:mm", { locale });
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
  const dateLocale = useDateFnsLocale();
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
      toast.error("Por favor, informe o motivo do cancelamento");
      return;
    }

    try {
      await cancelMutation.mutateAsync({
        reason: cancelReason,
      });
      toast.success("Solicitação cancelada com sucesso");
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
      toast.error("Erro ao baixar documento assinado");
    }
  };

  const handleBiometricSuccess = async (verificationId: string) => {
    if (!currentMember?.id) {
      toast.error("Erro: membro não encontrado");
      return;
    }

    try {
      await updateBiometricMutation.mutateAsync({
        memberId: currentMember.id,
        biometricVerificationId: verificationId,
      });
      toast.success("Identidade validada com sucesso!");
      setShowBiometricModal(false);
    } catch (error) {
      console.error("Failed to update member biometric verification:", error);
      toast.error("Erro ao atualizar verificação biométrica");
    }
  };

  const signers = [...request.signers].sort((a, b) => a.order - b.order);
  const signedCount = signers.filter((s) => s.status === SignerStatus.SIGNED).length;
  const sequential = request.flowType === SignatureFlowType.SEQUENTIAL;
  // In a sequential flow only the first pending signer can sign right now.
  const currentTurnId = sequential ? signers.find((s) => s.status === SignerStatus.PENDING)?.id : undefined;
  const requester = `${request.requestedBy.firstName} ${request.requestedBy.lastName}`;
  const canSignNow = signCheck.canSign && hasCPF && !isLoadingMember && !!currentMember?.biometricVerificationId;
  const signedFileName = signedVersion ? `documento-assinado-${signedVersion.id}.pdf` : "";

  return (
    <>
      <article className="flex flex-col gap-3 rounded-de-md border border-de-border bg-de-surface p-3.5">
        {/* Status line */}
        <div className="flex items-start gap-2">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Badge tone={STATUS_TONE[request.status] ?? "neutral"}>{getSignatureStatusLabel(request.status)}</Badge>
              <span className="text-xs text-de-ink-muted tabular-nums">
                {signedCount} de {signers.length} {signers.length === 1 ? "assinatura" : "assinaturas"}
              </span>
            </div>
            <p className="m-0 text-xs leading-4 text-de-ink-subtle">
              Versão {request.version.versionNumber} · {sequential ? "em ordem" : "em paralelo"} · por {requester} em{" "}
              <span title={dateTime(request.createdAt, dateLocale)}>{shortDate(request.createdAt, dateLocale)}</span>
            </p>
          </div>

          {(onViewDocument || canCancel) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" aria-label="Mais ações da solicitação" className={iconButton}>
                  <MoreHorizontal className="size-4" strokeWidth={1.75} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52 font-de-sans">
                {onViewDocument && (
                  <DropdownMenuItem onClick={onViewDocument}>
                    <Eye className="mr-2 size-4" />
                    Ver versão enviada
                  </DropdownMenuItem>
                )}
                {canCancel && (
                  <DropdownMenuItem
                    className="text-de-danger focus:text-de-danger"
                    disabled={cancelMutation.isPending}
                    onClick={() => setShowCancelDialog(true)}
                  >
                    <X className="mr-2 size-4" />
                    Cancelar solicitação
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {/* Signers */}
        <ol className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Assinantes">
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
                    {signer.isExternal && <span className="ml-1.5 text-xs font-normal text-de-ink-subtle">externo</span>}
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
                  title={signed && signer.signedAt ? dateTime(signer.signedAt, dateLocale) : undefined}
                >
                  {signed ? (
                    <>
                      <Check className="size-3.5" aria-hidden="true" />
                      {signer.signedAt ? shortDate(signer.signedAt, dateLocale) : "Assinou"}
                    </>
                  ) : declined ? (
                    <>
                      <X className="size-3.5" aria-hidden="true" />
                      Recusou
                    </>
                  ) : (
                    <>
                      <Clock className="size-3.5" aria-hidden="true" />
                      {isTurn ? "Vez de assinar" : "Aguardando"}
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
                ? "Gerando documento assinado…"
                : "O documento assinado ainda não está disponível."}
            </p>
          </div>
        )}
        {signedVersion && (
          <div className="flex items-center gap-2.5 rounded-de-sm bg-de-success-soft/60 px-2.5 py-2">
            <FileCheck className="size-4 shrink-0 text-de-success" strokeWidth={1.75} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="m-0 text-[13px] leading-5 font-medium">Documento assinado</p>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <p className="m-0 cursor-help truncate text-xs text-de-ink-muted">
                      {request.completedAt ? `Concluído em ${shortDate(request.completedAt, dateLocale)} · ` : ""}
                      <span className="font-de-mono">{formatSignatureHash(signedVersion.documentHash)}</span>
                    </p>
                  </TooltipTrigger>
                  <TooltipContent>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold">Hash do documento ({signedVersion.hashAlgorithm})</p>
                      <p className="max-w-[300px] font-mono text-xs break-all">{signedVersion.documentHash}</p>
                    </div>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <button
              type="button"
              aria-label="Visualizar documento assinado"
              title="Visualizar"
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
              aria-label="Baixar documento assinado"
              title="Baixar"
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
            Sua assinatura é solicitada, mas não foi possível verificar seus dados.
          </InlineError>
        )}
        {needsCPF && (
          <div className="flex flex-col gap-2 rounded-de-sm bg-de-brand-soft px-3 py-2.5">
            <p className="m-0 text-[13px] text-de-brand-ink">
              Sua assinatura é solicitada. Antes de assinar, cadastre seu CPF.
            </p>
            <Button size="sm" variant="primary" className="self-start" onClick={() => setShowProfileModal(true)}>
              <AlertCircle strokeWidth={1.75} aria-hidden="true" />
              Cadastrar CPF
            </Button>
          </div>
        )}
        {needsBiometricVerification && (
          <div className="flex flex-col gap-2 rounded-de-sm bg-de-brand-soft px-3 py-2.5">
            <p className="m-0 text-[13px] text-de-brand-ink">
              Sua assinatura é solicitada. Antes da primeira assinatura, valide sua identidade.
            </p>
            <Button
              size="sm"
              variant="primary"
              className="self-start"
              onClick={() => setShowBiometricModal(true)}
              disabled={isLoadingMember || !currentMember}
            >
              <ShieldCheck strokeWidth={1.75} aria-hidden="true" />
              Validar identidade
            </Button>
          </div>
        )}
        {canSignNow && (
          <Button size="sm" variant="primary" className="self-start" onClick={() => setShowSignDialog(true)}>
            <PenLine strokeWidth={1.75} aria-hidden="true" />
            Assinar documento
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
            <AlertDialogTitle>Cancelar esta solicitação?</AlertDialogTitle>
            <AlertDialogDescription>
              Quem ainda não assinou não poderá mais assinar, e todos os assinantes serão avisados. Não dá para desfazer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <Label htmlFor={`cancel-reason-${request.id}`}>Motivo do cancelamento</Label>
            <Textarea
              id={`cancel-reason-${request.id}`}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Os assinantes verão este motivo."
              className="min-h-[80px]"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCancel}
              disabled={!cancelReason.trim() || cancelMutation.isPending}
              className="bg-destructive hover:bg-destructive/90"
            >
              Cancelar solicitação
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
