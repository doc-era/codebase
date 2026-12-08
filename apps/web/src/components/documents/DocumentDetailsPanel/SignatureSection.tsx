"use client";

import { SignatureFeatureGate } from "../signatures/SignatureFeatureGate";
import { SignatureRequestsSection } from "../signatures/SignatureRequestsSection";
import { DocumentSectionProps } from "./types";
import { useMemo } from "react";
import { DocumentVersion } from "@/types/document";

interface SignatureSectionProps extends DocumentSectionProps {
  versions: DocumentVersion[];
  currentUserId: string;
  onViewDocument: (versionId: string) => void;
}

export function SignatureSection({
  selectedNode,
  orgId,
  versions,
  currentUserId,
  onViewDocument,
}: SignatureSectionProps) {
  // Check if there are any PDF versions
  const hasPdfVersion = useMemo(
    () =>
      versions.some((version) =>
        version.storageFile?.mimeType?.includes("pdf")
      ),
    [versions]
  );

  if (!hasPdfVersion) {
    return null;
  }

  // The gate checks the Document Signer product (and shows an error if the plan failed to load).
  return (
    <SignatureFeatureGate organizationId={orgId}>
      <SignatureRequestsSection
        documentId={selectedNode.id}
        organizationId={orgId}
        versions={versions}
        currentUserId={currentUserId}
        onViewDocument={onViewDocument}
      />
    </SignatureFeatureGate>
  );
}
