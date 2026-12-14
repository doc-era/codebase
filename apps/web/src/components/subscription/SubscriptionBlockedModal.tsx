"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import type { MessageKey } from "@doc-era/i18n";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ShieldX, TriangleAlert, Mail, Building2 } from "lucide-react";
import { Button } from "@/components/de";
import { dialogClass, dialogTitleClass } from "@/components/customers/ui";
import { cn } from "@/lib/utils";
import { useOrganization } from "@/contexts/OrganizationContext";

const REASON_TEXT: Record<string, MessageKey> = {
  canceled: "org.subscription.blocked.reason.canceled",
  past_due: "org.subscription.blocked.reason.past_due",
  paused: "org.subscription.blocked.reason.paused",
  expired: "org.subscription.blocked.reason.expired",
};

interface SubscriptionBlockedModalProps {
  hasBillingManage: boolean;
  reason: string;
  orgId: string;
}

export function SubscriptionBlockedModal({
  hasBillingManage,
  reason,
  orgId,
}: SubscriptionBlockedModalProps) {
  const t = useTranslations();
  const router = useRouter();
  const { currentOrganization } = useOrganization();

  const handleManageSubscription = () => {
    router.push(`/dashboard/${orgId}/settings/subscription`);
  };

  const reasonText = t(REASON_TEXT[reason] ?? "org.subscription.blocked.reason.default");

  return (
    <AlertDialog open={true}>
      <AlertDialogContent className={cn(dialogClass, "max-w-md")}>
        <AlertDialogHeader className="items-center text-center sm:text-center">
          <span
            className={cn(
              "mb-2 grid size-12 place-items-center rounded-de-lg [&_svg]:size-6",
              hasBillingManage ? "bg-de-warning-soft text-de-warning" : "bg-de-danger-soft text-de-danger"
            )}
            aria-hidden="true"
          >
            {hasBillingManage ? <TriangleAlert strokeWidth={1.75} /> : <ShieldX strokeWidth={1.75} />}
          </span>
          <AlertDialogTitle className={cn(dialogTitleClass, "text-xl leading-7")}>
            {hasBillingManage ? t("org.subscription.blocked.titleManager") : t("org.subscription.blocked.titleMember")}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="flex flex-col gap-3 text-sm leading-5 text-de-ink-muted">
              {hasBillingManage ? (
                <>
                  <p className="m-0">{reasonText}</p>
                  <p className="m-0">
                    {t("org.subscription.blocked.payToContinue")}
                  </p>
                </>
              ) : (
                <>
                  <p className="m-0">
                    {t("org.subscription.blocked.contactAdmin", { reason: reasonText })}
                  </p>

                  {currentOrganization && (
                    <div className="mt-1 flex flex-col gap-2 rounded-de-md bg-de-surface-sunken px-4 py-3 text-left text-[13px] leading-[18px]">
                      <p className="m-0 flex items-start gap-2 font-medium text-de-ink">
                        <Building2 className="mt-px size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        {t("org.subscription.blocked.organization", { name: currentOrganization.name })}
                      </p>
                      <p className="m-0 flex items-start gap-2">
                        <Mail className="mt-px size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        {t("org.subscription.blocked.moreInfo")}
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        {hasBillingManage && (
          <AlertDialogFooter>
            <Button variant="primary" onClick={handleManageSubscription} className="w-full">
              {t("org.subscription.blocked.manage")}
            </Button>
          </AlertDialogFooter>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
