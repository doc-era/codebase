"use client";

import { useState } from "react";
import { SignatureRequestListItem } from "@/types/signature";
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
  Eye,
  X,
  User,
  Calendar,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  getFlowTypeLabel,
  canCancelRequest,
  canSignRequest,
} from "@/lib/signatureUtils";
import { useCancelSignatureRequestMutation } from "@/hooks/api/signatures/use-cancel-signature-request.mutation";
import { SignDocumentDialog } from "./SignDocumentDialog";
import { SignatureProgressTimeline } from "./SignatureProgressTimeline";
import { toast } from "sonner";

interface SignatureRequestCardProps {
  request: SignatureRequestListItem;
  currentUserId: string;
  organizationId: string;
  onViewDocument?: () => void;
}

export function SignatureRequestCard({
  request,
  currentUserId,
  organizationId,
  onViewDocument,
}: SignatureRequestCardProps) {
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [showSignDialog, setShowSignDialog] = useState(false);

  const cancelMutation = useCancelSignatureRequestMutation({
    organizationId,
    requestId: request.id,
  });
  console.log(request);

  const canCancel = canCancelRequest(request, currentUserId);
  const signCheck = canSignRequest(request, currentUserId);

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
              {signCheck.canSign && (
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
    </>
  );
}
