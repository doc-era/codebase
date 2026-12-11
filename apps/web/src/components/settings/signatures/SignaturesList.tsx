"use client";

import { useTranslations } from "next-intl";
import { PenLine } from "lucide-react";
import { Panel, PanelEmpty, PanelHeader, SkeletonLine } from "@/components/de";
import { SignatureImageItem } from "./SignatureImageItem";

interface Signature {
  id: string;
  storageFileId: string;
  type: "text" | "upload" | "draw";
  isActive: boolean;
  createdAt: string;
}

interface SignaturesListProps {
  signatures: Signature[];
  isLoading: boolean;
  onSetActive: (id: string) => void;
  onDelete: (id: string) => void;
  isSettingActive: boolean;
  isDeleting: boolean;
}

export function SignaturesList({
  signatures,
  isLoading,
  onSetActive,
  onDelete,
  isSettingActive,
  isDeleting,
}: SignaturesListProps) {
  const t = useTranslations();
  return (
    <Panel aria-label={t("signing.settings.listTitle")} className="self-start">
      <PanelHeader size="sm" title={t("signing.settings.listTitle")} description={t("signing.settings.listDescription")} />
      {isLoading ? (
        <div className="flex flex-col gap-3 p-5" aria-busy="true" aria-label={t("signing.settings.loadingList")}>
          {[0, 1].map((i) => (
            <SkeletonLine key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : signatures.length === 0 ? (
        <PanelEmpty icon={<PenLine strokeWidth={1.75} />} title={t("signing.settings.emptyTitle")}>
          {t("signing.settings.emptyDescription")}
        </PanelEmpty>
      ) : (
        <ul className="m-0 list-none p-0">
          {signatures.map((sig) => (
            <SignatureImageItem
              key={sig.id}
              signature={sig}
              onSetActive={onSetActive}
              onDelete={onDelete}
              isSettingActive={isSettingActive}
              isDeleting={isDeleting}
            />
          ))}
        </ul>
      )}
    </Panel>
  );
}
