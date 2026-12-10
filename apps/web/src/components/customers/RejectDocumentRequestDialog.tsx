"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/de";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useRejectDocumentRequest } from "@/hooks/api/customers/use-customer-document-request.mutations";
import { dialogClass, dialogTitleClass } from "./ui";

interface RejectDocumentRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  customerId: string;
  requestId: string;
  requestTitle: string;
}

export function RejectDocumentRequestDialog({
  open,
  onOpenChange,
  organizationId,
  customerId,
  requestId,
  requestTitle,
}: RejectDocumentRequestDialogProps) {
  const [reason, setReason] = useState("");
  const rejectMutation = useRejectDocumentRequest(organizationId, customerId);

  useEffect(() => {
    if (!open) setReason("");
  }, [open]);

  const handleClose = () => {
    if (!rejectMutation.isPending) onOpenChange(false);
  };

  const canSubmit = !!reason.trim() && !rejectMutation.isPending;

  const handleSubmit = () => {
    if (!canSubmit) return;
    rejectMutation.mutate(
      { requestId, reason: reason.trim() },
      { onSuccess: () => onOpenChange(false), onError: () => onOpenChange(false) }
    );
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className={`${dialogClass} sm:max-w-[460px]`}>
        <DialogHeader>
          <DialogTitle className={dialogTitleClass}>Recusar documento</DialogTitle>
          <DialogDescription>
            O cliente verá o motivo e poderá enviar &quot;{requestTitle}&quot; de novo.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="reject-request-reason">
            Motivo <span className="text-de-danger">*</span>
          </Label>
          <Textarea
            id="reject-request-reason"
            rows={4}
            maxLength={500}
            placeholder="Ex.: a imagem está cortada"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={rejectMutation.isPending}
          />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={handleClose} disabled={rejectMutation.isPending}>
            Cancelar
          </Button>
          <Button variant="danger" onClick={handleSubmit} disabled={!canSubmit}>
            {rejectMutation.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
            Recusar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
