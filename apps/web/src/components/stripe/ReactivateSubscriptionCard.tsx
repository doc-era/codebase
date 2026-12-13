"use client";

import { useTranslations } from "next-intl";
import { Callout, Panel, PanelHeader } from "@/components/de";
import { FinePrint } from "./CardField";

export function ReactivateSubscriptionCard() {
  const t = useTranslations();
  return (
    <Panel aria-labelledby="reactivate-subscription-title">
      <PanelHeader
        titleId="reactivate-subscription-title"
        title={t("billing.reactivate.title")}
        description={t("billing.reactivate.description")}
      />
      <div className="flex flex-col gap-4 px-6 py-5">
        <Callout tone="info" title={t("billing.reactivate.howTo")}>
          <ol className="m-0 flex list-decimal flex-col gap-0.5 pl-4">
            <li>{t("billing.reactivate.step1")}</li>
            <li>{t("billing.reactivate.step2")}</li>
            <li>{t("billing.reactivate.step3")}</li>
          </ol>
        </Callout>

        <FinePrint
          items={[
            t("billing.reactivate.finePrint.dataKept"),
            t("billing.reactivate.finePrint.chooseProducts"),
            t("billing.reactivate.finePrint.billingAfterTrial"),
          ]}
        />
      </div>
    </Panel>
  );
}
