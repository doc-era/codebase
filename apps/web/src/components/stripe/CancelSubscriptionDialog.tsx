"use client";

import { useState } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, Loader2 } from "lucide-react";
import { useCancelSubscriptionMutation } from "@/hooks/api/stripe/use-cancel-subscription.mutation";
import { toast } from "sonner";

interface CancelSubscriptionDialogProps {
  organizationId: string;
  currentPeriodEnd?: Date | null;
}

export function CancelSubscriptionDialog({
  organizationId,
  currentPeriodEnd,
}: CancelSubscriptionDialogProps) {
  const [open, setOpen] = useState(false);
  const cancelMutation = useCancelSubscriptionMutation();

  const handleCancel = async () => {
    try {
      await cancelMutation.mutateAsync({ organizationId });
      toast.success(
        "Assinatura cancelada com sucesso. Você manterá acesso até o fim do período atual.",
      );
      setOpen(false);
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error && "response" in error
          ? (error as { response?: { data?: { message?: string } } }).response
              ?.data?.message
          : undefined;
      toast.error(errorMessage || "Erro ao cancelar assinatura");
    }
  };

  const formattedEndDate = currentPeriodEnd
    ? format(new Date(currentPeriodEnd), "dd 'de' MMMM 'de' yyyy", {
        locale: ptBR,
      })
    : "data não disponível";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="destructive">Cancelar Assinatura</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancelar Assinatura</DialogTitle>
          <DialogDescription>
            Tem certeza que deseja cancelar sua assinatura?
          </DialogDescription>
        </DialogHeader>

        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            <strong>Importante:</strong> Você continuará tendo acesso a todos os
            recursos até o fim do período atual em {formattedEndDate}. Após essa
            data, sua assinatura será encerrada.
          </AlertDescription>
        </Alert>

        <div className="space-y-2 text-sm text-muted-foreground">
          <p>• Você não será cobrado novamente</p>
          <p>• Seus dados serão mantidos por 30 dias após o cancelamento</p>
          <p>• Você pode reativar sua assinatura a qualquer momento</p>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={cancelMutation.isPending}
          >
            Voltar
          </Button>
          <Button
            variant="destructive"
            onClick={handleCancel}
            disabled={cancelMutation.isPending}
          >
            {cancelMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Cancelando...
              </>
            ) : (
              "Confirmar Cancelamento"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
