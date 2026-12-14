"use client";

import { useState } from "react";
import { format } from "date-fns";
import { useTranslations } from "next-intl";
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
import { billingErrorMessage } from "./billing-error";

interface CancelSubscriptionDialogProps {
  organizationId: string;
  currentPeriodEnd?: Date | null;
}

export function CancelSubscriptionDialog({
  organizationId,
  currentPeriodEnd,
}: CancelSubscriptionDialogProps) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const [open, setOpen] = useState(false);
  const cancelMutation = useCancelSubscriptionMutation();

  const handleCancel = async () => {
    try {
      await cancelMutation.mutateAsync({ organizationId });
      toast.success(t("billing.cancelDialog.success"));
      setOpen(false);
    } catch (error: unknown) {
      toast.error(billingErrorMessage(error, t("billing.cancelDialog.error")));
    }
  };

  const formattedEndDate = currentPeriodEnd
    ? format(new Date(currentPeriodEnd), "PPP", {
        locale: dateLocale,
      })
    : t("billing.cancelDialog.dateUnavailable");

  const important = t.rich("billing.cancelDialog.important", {
    date: formattedEndDate,
    strong: (chunks) => <strong>{chunks}</strong>,
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="danger">{t("billing.cancelDialog.trigger")}</Button>
      </DialogTrigger>
      <DialogContent className={dialogClass}>
        <DialogHeader>
          <DialogTitle className={dialogTitleClass}>{t("billing.cancelDialog.title")}</DialogTitle>
          <DialogDescription>{t("billing.cancelDialog.description")}</DialogDescription>
        </DialogHeader>

        <Callout tone="warning">
          {important}
        </Callout>

        <FinePrint
          items={[
            t("billing.cancelDialog.finePrint.noMoreCharges"),
            t("billing.cancelDialog.finePrint.dataKept"),
            t("billing.cancelDialog.finePrint.reactivate"),
          ]}
        />

        <DialogFooter>
          <Button onClick={() => setOpen(false)} disabled={cancelMutation.isPending}>
            {t("billing.cancelDialog.back")}
          </Button>
          <Button variant="danger" onClick={handleCancel} disabled={cancelMutation.isPending}>
            {cancelMutation.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
            {cancelMutation.isPending ? t("billing.cancelDialog.canceling") : t("billing.cancelDialog.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
