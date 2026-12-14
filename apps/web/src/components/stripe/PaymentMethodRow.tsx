"use client";

import { useState } from "react";
import { PaymentMethod } from "@/types/payment-method";
import { Badge, Button, buttonClass } from "@/components/de";
import { dialogClass, dialogTitleClass } from "@/components/customers/ui";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { CreditCard, Trash2, Star } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { billingErrorMessage } from "./billing-error";
import { useSetDefaultPaymentMethodMutation } from "@/hooks/api/stripe/use-set-default-payment-method.mutation";
import { useRemovePaymentMethodMutation } from "@/hooks/api/stripe/use-remove-payment-method.mutation";

interface Props {
  paymentMethod: PaymentMethod;
  organizationId: string;
}

// Card brand icons mapping
const getCardBrandName = (brand: string): string => {
  const brandMap: Record<string, string> = {
    visa: "Visa",
    mastercard: "Mastercard",
    amex: "American Express",
    discover: "Discover",
    diners: "Diners Club",
    jcb: "JCB",
    unionpay: "UnionPay",
  };
  return brandMap[brand.toLowerCase()] || brand.toUpperCase();
};

/** One saved card, as a row of the payment methods panel. */
export const PaymentMethodRow = ({ paymentMethod, organizationId }: Props) => {
  const t = useTranslations();
  const [isRemoving, setIsRemoving] = useState(false);
  const [isSetting, setIsSetting] = useState(false);

  const setDefaultMutation = useSetDefaultPaymentMethodMutation();
  const removeMutation = useRemovePaymentMethodMutation();

  const handleSetDefault = async () => {
    setIsSetting(true);
    try {
      await setDefaultMutation.mutateAsync({
        organizationId,
        paymentMethodId: paymentMethod.id,
      });
      toast.success(t("billing.paymentMethods.row.setDefaultSuccess"));
    } catch (error) {
      toast.error(billingErrorMessage(error, t("billing.paymentMethods.row.setDefaultError")));
    } finally {
      setIsSetting(false);
    }
  };

  const handleRemove = async () => {
    setIsRemoving(true);
    try {
      await removeMutation.mutateAsync({
        organizationId,
        paymentMethodId: paymentMethod.id,
      });
      toast.success(t("billing.paymentMethods.row.removeSuccess"));
    } catch (error) {
      toast.error(billingErrorMessage(error, t("billing.paymentMethods.row.removeError")));
    } finally {
      setIsRemoving(false);
    }
  };

  const label = `${getCardBrandName(paymentMethod.card.brand)} •••• ${paymentMethod.card.last4}`;

  return (
    <li className="flex flex-wrap items-center gap-3 border-t border-de-border px-6 py-3.5 first:border-t-0">
      <span
        className="grid size-8 shrink-0 place-items-center rounded-de-sm bg-de-brand-soft text-de-brand-ink"
        aria-hidden="true"
      >
        <CreditCard className="size-4" strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="m-0 font-medium text-de-ink tabular-nums">{label}</p>
          {paymentMethod.isDefault && <Badge tone="success">{t("billing.paymentMethods.row.active")}</Badge>}
        </div>
        <p className="m-0 text-[13px] leading-[18px] text-de-ink-muted tabular-nums">
          {t("billing.paymentMethods.row.expires", {
            month: String(paymentMethod.card.expMonth).padStart(2, "0"),
            year: String(paymentMethod.card.expYear),
          })}
        </p>
      </div>

      {!paymentMethod.isDefault && (
        <div className="flex items-center gap-1">
          <Button size="sm" onClick={handleSetDefault} disabled={isSetting}>
            <Star strokeWidth={1.75} aria-hidden="true" />
            {t("billing.paymentMethods.row.setDefault")}
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <button
                type="button"
                disabled={isRemoving}
                aria-label={t("billing.paymentMethods.row.removeLabel", { card: label })}
                className="grid size-8 place-items-center rounded-de-sm text-de-ink-muted hover:bg-de-danger-soft hover:text-de-danger focus-visible:outline-2 focus-visible:outline-de-focus-ring disabled:opacity-45"
              >
                <Trash2 className="size-4" strokeWidth={1.75} />
              </button>
            </AlertDialogTrigger>
            <AlertDialogContent className={dialogClass}>
              <AlertDialogHeader>
                <AlertDialogTitle className={dialogTitleClass}>{t("billing.paymentMethods.row.removeTitle")}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t("billing.paymentMethods.row.removeDescription")}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("billing.paymentMethods.row.cancel")}</AlertDialogCancel>
                <AlertDialogAction onClick={handleRemove} className={buttonClass({ variant: "danger" })}>
                  {t("billing.paymentMethods.row.remove")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}
    </li>
  );
};
