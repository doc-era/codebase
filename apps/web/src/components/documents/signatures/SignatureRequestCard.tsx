"use client";

import { useState } from "react";
import {
  SignatureRequestListItem,
  SignedDocumentVersion,
} from "@/types/signature";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SignatureStatusBadge } from "./SignatureStatusBadge";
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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Eye,
  X,
  User,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Download,
  Hash,
  FileCheck,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  getFlowTypeLabel,
  canCancelRequest,
  canSignRequest,
  formatSignatureHash,
} from "@/lib/signatureUtils";
import { useCancelSignatureRequestMutation } from "@/hooks/api/signatures/use-cancel-signature-request.mutation";
import { SignDocumentDialog } from "./SignDocumentDialog";
import { SignatureProgressTimeline } from "./SignatureProgressTimeline";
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
}

export function SignatureRequestCard({
  request,
  currentUserId,
  organizationId,
  onViewDocument,
  signedVersion,
}: SignatureRequestCardProps) {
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

  const canCancel = canCancelRequest(request, currentUserId);
  const signCheck = canSignRequest(request, currentUserId);

  // Fetch current member to check biometric verification status
  const { data: currentMember, isLoading: isLoadingMember } =
    useCurrentMemberQuery({
      orgId: organizationId,
      enabled: !!organizationId,
    });

  // Fetch user profile to check CPF
  const { data: userProfile, isLoading: isLoadingProfile } = useProfileQuery(
    signCheck.canSign && !!organizationId
  );

  const updateBiometricMutation = useUpdateMemberBiometricVerificationMutation({
    orgId: organizationId,
  });

  // Check if member needs biometric verification
  const needsBiometricVerification =
    signCheck.canSign &&
    !isLoadingMember &&
    currentMember &&
    !currentMember.biometricVerificationId;

  // Check if user needs CPF registration
  const needsCPF =
    signCheck.canSign && !isLoadingProfile && userProfile && !userProfile.cpf;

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

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <SignatureStatusBadge status={request.status} />
                <Badge variant="outline" className="text-xs">
                  {getFlowTypeLabel(request.flowType)}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  Criado em{" "}
                  {format(
                    new Date(request.createdAt),
                    "dd/MM/yyyy 'às' HH:mm",
                    {
                      locale: ptBR,
                    }
                  )}
                </span>
              </div>
              <CardTitle className="text-base">
                {request.document.name} - Versão {request.version.versionNumber}
              </CardTitle>
            </div>

            <div className="flex gap-2">
              {onViewDocument && (
                <Button variant="outline" size="sm" onClick={onViewDocument}>
                  <Eye className="h-4 w-4 mr-2" />
                  Visualizar
                </Button>
              )}
              {needsCPF && (
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => setShowProfileModal(true)}
                  disabled={isLoadingProfile || !userProfile}
                >
                  <AlertCircle className="h-4 w-4 mr-2" />
                  Cadastrar CPF
                </Button>
              )}
              {needsBiometricVerification &&
                !needsCPF &&
                !isLoadingProfile &&
                userProfile?.cpf && (
                  <Button
                    variant="default"
                    size="sm"
                    onClick={() => setShowBiometricModal(true)}
                    disabled={isLoadingMember || !currentMember}
                  >
                    <User className="h-4 w-4 mr-2" />
                    Validar Identidade
                  </Button>
                )}
              {signCheck.canSign &&
                !isLoadingMember &&
                !isLoadingProfile &&
                currentMember?.biometricVerificationId &&
                userProfile?.cpf && (
                  <Button
                    variant="default"
                    size="sm"
                    onClick={() => setShowSignDialog(true)}
                  >
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    Assinar
                  </Button>
                )}
              {canCancel && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowCancelDialog(true)}
                  disabled={cancelMutation.isPending}
                >
                  <X className="h-4 w-4 mr-2" />
                  Cancelar
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Requester Info */}
          <div className="flex items-center gap-2 text-sm">
            <User className="h-4 w-4 text-muted-foreground" />
            <span className="text-muted-foreground">Solicitado por:</span>
            <span className="font-medium">
              {request.requestedBy.firstName} {request.requestedBy.lastName}
            </span>
            <span className="text-muted-foreground">
              ({request.requestedBy.email})
            </span>
          </div>

          {/* Signature Progress Timeline */}
          <div>
            <p className="text-sm text-muted-foreground mb-3">Assinantes:</p>
            <SignatureProgressTimeline
              signers={request.signers}
              flowType={request.flowType}
            />
          </div>

          {/* Signed Version */}
          {signedVersion && (
            <div className="p-4 bg-muted/50 rounded-lg border border-border space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <FileCheck className="h-5 w-5 text-green-500" />
                    <h4 className="font-medium">Documento Assinado</h4>
                    <Badge variant="secondary" className="text-xs">
                      {signedVersion.signaturesCount}{" "}
                      {signedVersion.signaturesCount === 1
                        ? "assinatura"
                        : "assinaturas"}
                    </Badge>
                  </div>

                  <div className="text-sm text-muted-foreground space-y-1">
                    <p>
                      Criado em{" "}
                      {format(
                        new Date(signedVersion.createdAt),
                        "dd/MM/yyyy 'às' HH:mm",
                        {
                          locale: ptBR,
                        }
                      )}
                    </p>

                    <div className="flex items-center gap-2">
                      <Hash className="h-3 w-3" />
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="font-mono text-xs cursor-help">
                              {formatSignatureHash(signedVersion.documentHash)}
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>
                            <div className="space-y-1">
                              <p className="font-semibold text-xs">
                                Hash do Documento
                              </p>
                              <p className="font-mono text-xs break-all max-w-[300px]">
                                {signedVersion.documentHash}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                Algoritmo: {signedVersion.hashAlgorithm}
                              </p>
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setPreviewSignedVersion({
                              storageFileId: signedVersion.storageFileId,
                              mimeType: "application/pdf",
                              fileName: `documento-assinado-${signedVersion.id}.pdf`,
                            })
                          }
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>Visualizar documento assinado</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            handleDownloadSignedVersion(
                              signedVersion.storageFileId,
                              `documento-assinado-${signedVersion.id}.pdf`
                            )
                          }
                          disabled={downloadMutation.isPending}
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>Baixar documento assinado</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
              </div>
            </div>
          )}

          {/* Completion */}
          {request.completedAt && (
            <div className="flex items-center gap-2 text-sm">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">Concluído em:</span>
              <span className="font-medium">
                {format(
                  new Date(request.completedAt),
                  "dd/MM/yyyy 'às' HH:mm",
                  {
                    locale: ptBR,
                  }
                )}
              </span>
            </div>
          )}

          {/* Message */}
          {request.message && (
            <div className="p-3 bg-muted rounded-md">
              <p className="text-sm text-muted-foreground mb-1">Mensagem:</p>
              <p className="text-sm">{request.message}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Sign Document Dialog */}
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

      {/* Cancel Dialog */}
      <AlertDialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-destructive" />
              Cancelar Solicitação de Assinatura
            </AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. Os assinantes serão notificados
              do cancelamento.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="space-y-2">
            <Label htmlFor="cancel-reason">Motivo do cancelamento</Label>
            <Textarea
              id="cancel-reason"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Informe o motivo do cancelamento..."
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
              Cancelar Solicitação
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Preview Dialog for Signed Version */}
      {previewSignedVersion && (
        <DocumentPreviewDialog
          open={!!previewSignedVersion}
          onOpenChange={(open) => !open && setPreviewSignedVersion(null)}
          storageFileId={previewSignedVersion.storageFileId}
          mimeType={previewSignedVersion.mimeType}
          fileName={previewSignedVersion.fileName}
        />
      )}

      {/* Biometric Verification Modal */}
      <BiometricVerificationModal
        open={showBiometricModal}
        onOpenChange={setShowBiometricModal}
        onSuccess={handleBiometricSuccess}
        organizationId={organizationId}
      />

      {/* Profile Modal for CPF registration */}
      <ProfileModal
        open={showProfileModal}
        onOpenChange={setShowProfileModal}
      />
    </>
  );
}
