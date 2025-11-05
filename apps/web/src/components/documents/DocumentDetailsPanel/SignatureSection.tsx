"use client";

import { Separator } from "@/components/ui/separator";
import { SignatureFeatureGate } from "../signatures/SignatureFeatureGate";
import { SignatureRequestsSection } from "../signatures/SignatureRequestsSection";
import { SignedVersionsSection } from "../signatures/SignedVersionsSection";
import { DocumentSectionProps } from "./types";
import { useOrganizationProduct } from "../../../hooks/use-product";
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
  const hasProduct = useOrganizationProduct(orgId);
  const hasSignatureProduct = useMemo(
    () => hasProduct("document-signer"),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // Check if there are any PDF versions
  const hasPdfVersion = useMemo(
    () =>
      versions.some((version) =>
        version.storageFile?.mimeType?.includes("pdf")
      ),
    [versions]
  );

  if (!hasSignatureProduct || !hasPdfVersion) {
    return null;
  }

  return (
    <>
      <Separator />
      <SignatureFeatureGate organizationId={orgId}>
        <SignatureRequestsSection
          documentId={selectedNode.id}
          organizationId={orgId}
          versions={versions}
          currentUserId={currentUserId}
          onViewDocument={onViewDocument}
        />
      </SignatureFeatureGate>

      <Separator />
      <SignatureFeatureGate organizationId={orgId}>
        <SignedVersionsSection
          documentId={selectedNode.id}
          organizationId={orgId}
        />
      </SignatureFeatureGate>
    </>
  );
}
