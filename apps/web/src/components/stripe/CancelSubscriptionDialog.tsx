"use client";

import { useState } from "react";
import { format } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Loader2 } from "lucide-react";
import { Button, Callout } from "@/components/de";
import { dialogClass, dialogTitleClass } from "@/components/customers/ui";
import { FinePrint } from "./CardField";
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
  const dateLocale = useDateFnsLocale();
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
        locale: dateLocale,
      })
    : "data não disponível";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="danger">Cancelar assinatura</Button>
      </DialogTrigger>
      <DialogContent className={dialogClass}>
        <DialogHeader>
          <DialogTitle className={dialogTitleClass}>Cancelar assinatura</DialogTitle>
          <DialogDescription>Tem certeza que deseja cancelar sua assinatura?</DialogDescription>
        </DialogHeader>

        <Callout tone="warning">
          <strong>Importante:</strong> Você continuará tendo acesso a todos os recursos até o fim do período atual em{" "}
          {formattedEndDate}. Após essa data, sua assinatura será encerrada.
        </Callout>

        <FinePrint
          items={[
            "Você não será cobrado novamente",
            "Seus dados serão mantidos por 30 dias após o cancelamento",
            "Você pode reativar sua assinatura a qualquer momento",
          ]}
        />

        <DialogFooter>
          <Button onClick={() => setOpen(false)} disabled={cancelMutation.isPending}>
            Voltar
          </Button>
          <Button variant="danger" onClick={handleCancel} disabled={cancelMutation.isPending}>
            {cancelMutation.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
            {cancelMutation.isPending ? "Cancelando…" : "Confirmar cancelamento"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
