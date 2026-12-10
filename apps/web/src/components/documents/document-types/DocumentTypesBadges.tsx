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
import { format } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";

interface DocumentTypesBadgesProps {
  documentTypes: DocumentDocumentType[];
  maxDisplay?: number;
}

export function DocumentTypesBadges({
  documentTypes,
  maxDisplay = 3,
}: DocumentTypesBadgesProps) {
  const dateLocale = useDateFnsLocale();
  if (!documentTypes || documentTypes.length === 0) {
    return null;
  }

  const displayTypes = documentTypes.slice(0, maxDisplay);
  const remainingCount = documentTypes.length - maxDisplay;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {displayTypes.map((docType) => (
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
                  <strong>Atribuído por:</strong>{" "}
                  {docType.assignedByMember.name}
                </p>
                <p>
                  <strong>Data:</strong>{" "}
                  {format(new Date(docType.assignedAt), "dd MMM yyyy, HH:mm", {
                    locale: dateLocale,
                  })}
                </p>
              </div>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ))}
      {remainingCount > 0 && (
        <Badge variant="outline">
          +{remainingCount} {remainingCount === 1 ? "tipo" : "tipos"}
        </Badge>
      )}
    </div>
  );
}
