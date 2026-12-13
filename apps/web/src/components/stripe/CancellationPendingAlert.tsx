"use client";

import { format } from "date-fns";
import { useTranslations } from "next-intl";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { Callout } from "@/components/de";

interface CancellationPendingAlertProps {
  currentPeriodEnd: Date | null;
}

export function CancellationPendingAlert({
  currentPeriodEnd,
}: CancellationPendingAlertProps) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const formattedEndDate = currentPeriodEnd
    ? format(new Date(currentPeriodEnd), "PPP", {
        locale: dateLocale,
      })
    : t("billing.cancelDialog.dateUnavailable");

  const body = t.rich("billing.pendingCancellation.body", {
    date: formattedEndDate,
    strong: (chunks) => <strong>{chunks}</strong>,
  });

  return (
    <Callout tone="warning" title={t("billing.pendingCancellation.title")}>
      <p className="m-0">
        {body}
      </p>
      <p className="m-0 mt-1">
        {t("billing.pendingCancellation.contactSupport")}
      </p>
    </Callout>
  );
}
