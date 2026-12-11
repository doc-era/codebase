"use client";

import { Badge } from "@/components/ui/badge";
import { DocumentDocumentType } from "@/types/document";
import { Tag } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useTranslations } from "next-intl";
import { format } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";

// Locale tokens: medium date plus short time.
const ASSIGNED_AT_FORMAT = "PPp";

interface DocumentTypesBadgesProps {
  documentTypes: DocumentDocumentType[];
  maxDisplay?: number;
}

export function DocumentTypesBadges({
  documentTypes,
  maxDisplay = 3,
}: DocumentTypesBadgesProps) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  if (!documentTypes || documentTypes.length === 0) {
    return null;
  }

  const displayTypes = documentTypes.slice(0, maxDisplay);
  const remainingCount = documentTypes.length - maxDisplay;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {displayTypes.map((docType) => {
        const assignedAt = format(
          new Date(docType.assignedAt),
          ASSIGNED_AT_FORMAT,
          {
            locale: dateLocale,
          },
        );
        return (
          <TooltipProvider key={docType.id}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge variant="secondary" className="cursor-help">
                  <Tag className="mr-1 h-3 w-3" />
                  {docType.documentType.name}
                </Badge>
              </TooltipTrigger>
              <TooltipContent>
                <div className="space-y-1 text-sm">
                  <p>
                    <strong>
                      {t("documents.documentTypes.badges.assignedBy")}
                    </strong>{" "}
                    {docType.assignedByMember.name}
                  </p>
                  <p>
                    <strong>{t("documents.documentTypes.badges.date")}</strong>{" "}
                    {assignedAt}
                  </p>
                </div>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        );
      })}
      {remainingCount > 0 && (
        <Badge variant="outline">
          {t("documents.documentTypes.badges.more", { count: remainingCount })}
        </Badge>
      )}
    </div>
  );
}
