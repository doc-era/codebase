"use client";

import { useState, useEffect, useMemo } from "react";
import { TreeNode } from "@/types/document";
import { Separator } from "@/components/ui/separator";
import { useMembersQuery } from "@/hooks/api/organizations/use-members.query";
import { useDocumentVersionsQuery } from "@/hooks/api/documents/use-document-versions.query";
import { useOrganizationProduct } from "@/hooks/use-product";
import { DocumentPreviewDialog } from "../preview/DocumentPreviewDialog";
import { EditDocumentDialog, DeleteDocumentDialog } from "../documents";
import { EditFolderDialog, DeleteFolderDialog } from "../folders";
import { SuggestedDatesCard } from "../dates";
import { CommentsSidebar } from "../comments/CommentsSidebar";
import { InitiateApprovalDialog } from "../../workflows/approvals/InitiateApprovalDialog";
import { CreateSignatureRequestDialog } from "../signatures/CreateSignatureRequestDialog";
import { EmptyState } from "./EmptyState";
import { DocumentHeader } from "./DocumentHeader";
import { DepartmentsSection } from "./DepartmentsSection";
import { DocumentTypesSection } from "./DocumentTypesSection";
import { ApprovalWorkflowsSection } from "./ApprovalWorkflowsSection";
import { SignatureSection } from "./SignatureSection";
import { ImportantDatesSection } from "./ImportantDatesSection";
import { VersionHistorySection } from "./VersionHistorySection";
import { MetadataSection } from "./MetadataSection";
import { FolderContentSection } from "./FolderContentSection";
import { PreviewVersion } from "./types";

interface DocumentDetailsPanelProps {
  selectedNode: TreeNode | null;
  orgId: string;
}

export function DocumentDetailsPanel({
  selectedNode,
  orgId,
}: DocumentDetailsPanelProps) {
  const [previewVersion, setPreviewVersion] = useState<PreviewVersion | null>(
    null
  );
  const [editDocumentOpen, setEditDocumentOpen] = useState(false);
  const [editFolderOpen, setEditFolderOpen] = useState(false);
  const [deleteFolderOpen, setDeleteFolderOpen] = useState(false);
  const [deleteDocumentOpen, setDeleteDocumentOpen] = useState(false);
  const [showCommentsSidebar, setShowCommentsSidebar] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [currentMemberId, setCurrentMemberId] = useState<string>("");
  const [initiateApprovalOpen, setInitiateApprovalOpen] = useState(false);
  const [createSignatureRequestOpen, setCreateSignatureRequestOpen] =
    useState(false);
  const hasProduct = useOrganizationProduct(orgId);

  const hasWorkflowsProduct = useMemo(
    () => hasProduct("document-workflows"),
    [hasProduct]
  );
  const hasSignatureProduct = useMemo(
    () => hasProduct("document-signer"),
    [hasProduct]
  );

  // Get current user ID from localStorage
  useEffect(() => {
    const userStr = localStorage.getItem("user");
    if (userStr) {
      try {
        const user = JSON.parse(userStr);
        setCurrentUserId(user.id);
      } catch (error) {
        console.error("Error parsing user from localStorage", error);
      }
    }
  }, []);

  // Fetch organization members
  const { data: membersData } = useMembersQuery({
    orgId: orgId as string,
    page: 1,
    limit: 100,
    enabled: !!orgId,
  });

  // Find current member ID from members list
  useEffect(() => {
    if (membersData && currentUserId) {
      const currentMember = membersData.data.find(
        (member) => member.user.id === currentUserId
      );
      if (currentMember) {
        setCurrentMemberId(currentMember.id);
      }
    }
  }, [membersData, currentUserId]);

  // Fetch versions for documents (needed by signature section and comments)
  const { data: versionsData } = useDocumentVersionsQuery({
    organizationId: orgId as string,
    documentId: selectedNode?.id || "",
    enabled: selectedNode?.type === "document",
  });

  const handleViewDocument = (versionId: string) => {
    const version = versionsData?.versions?.find((v) => v.id === versionId);
    if (version) {
      setPreviewVersion({
        storageFileId: version.storageFile.id,
        mimeType: version.storageFile.mimeType,
        fileName: version.storageFile.originalName,
      });
    }
  };

  if (!selectedNode) {
    return <EmptyState />;
  }

  console.log(selectedNode.type);
  console.log(hasWorkflowsProduct);

  console.log(selectedNode.type === "document" && hasWorkflowsProduct);

  return (
    <div className="space-y-4 @[600px]:space-y-6 p-3 @[600px]:p-4">
      {/* Header */}
      <DocumentHeader
        selectedNode={selectedNode}
        orgId={orgId}
        onEditDocument={() => setEditDocumentOpen(true)}
        onDeleteDocument={() => setDeleteDocumentOpen(true)}
        onEditFolder={() => setEditFolderOpen(true)}
        onDeleteFolder={() => setDeleteFolderOpen(true)}
        onToggleComments={() => setShowCommentsSidebar(!showCommentsSidebar)}
        onInitiateApproval={() => setInitiateApprovalOpen(true)}
        onCreateSignatureRequest={() => setCreateSignatureRequestOpen(true)}
      />

      <Separator />

      {/* Departments */}
      <DepartmentsSection selectedNode={selectedNode} orgId={orgId} />

      {/* Document Types - only for documents */}
      {selectedNode.type === "document" && (
        <DocumentTypesSection
          selectedNode={selectedNode as TreeNode & { type: "document" }}
          orgId={orgId}
        />
      )}

      {/* Approval Workflows - only for documents */}
      {selectedNode.type === "document" && (
        <ApprovalWorkflowsSection
          selectedNode={selectedNode as TreeNode & { type: "document" }}
          orgId={orgId}
          onInitiateApproval={() => setInitiateApprovalOpen(true)}
        />
      )}

      {/* Signature Section - only for documents */}
      {selectedNode.type === "document" && (
        <SignatureSection
          selectedNode={selectedNode as TreeNode & { type: "document" }}
          orgId={orgId}
          versions={versionsData?.versions || []}
          currentUserId={currentUserId}
          onViewDocument={handleViewDocument}
        />
      )}

      {/* Suggested Dates - only for documents */}
      {selectedNode.type === "document" && (
        <SuggestedDatesCard
          documentId={selectedNode.id}
          organizationId={orgId as string}
        />
      )}

      {/* Important Dates - only for documents */}
      {selectedNode.type === "document" && (
        <ImportantDatesSection
          selectedNode={selectedNode as TreeNode & { type: "document" }}
          orgId={orgId}
        />
      )}

      {/* Version History - only for documents */}
      {selectedNode.type === "document" && (
        <VersionHistorySection
          selectedNode={selectedNode as TreeNode & { type: "document" }}
          orgId={orgId}
          currentUserId={currentUserId}
          onPreviewVersion={setPreviewVersion}
        />
      )}

      {/* Metadata */}
      <MetadataSection selectedNode={selectedNode} orgId={orgId} />

      {/* Children count - only for folders */}
      {selectedNode.type === "folder" && (
        <FolderContentSection
          selectedNode={selectedNode as TreeNode & { type: "folder" }}
          orgId={orgId}
        />
      )}

      {/* Preview Dialog */}
      {previewVersion && (
        <DocumentPreviewDialog
          open={!!previewVersion}
          onOpenChange={(open) => !open && setPreviewVersion(null)}
          storageFileId={previewVersion.storageFileId}
          mimeType={previewVersion.mimeType}
          fileName={previewVersion.fileName}
        />
      )}

      {/* Edit Document Dialog */}
      {selectedNode.type === "document" && (
        <EditDocumentDialog
          open={editDocumentOpen}
          onOpenChange={setEditDocumentOpen}
          organizationId={orgId as string}
          document={selectedNode}
        />
      )}

      {/* Delete Document Dialog */}
      {selectedNode.type === "document" && (
        <DeleteDocumentDialog
          open={deleteDocumentOpen}
          onOpenChange={setDeleteDocumentOpen}
          organizationId={orgId as string}
          document={selectedNode}
          onSuccess={() => {
            setDeleteDocumentOpen(false);
          }}
        />
      )}

      {/* Edit Folder Dialog */}
      {selectedNode.type === "folder" && (
        <EditFolderDialog
          open={editFolderOpen}
          onOpenChange={setEditFolderOpen}
          organizationId={orgId as string}
          folder={selectedNode}
        />
      )}

      {/* Delete Folder Dialog */}
      {selectedNode.type === "folder" && (
        <DeleteFolderDialog
          open={deleteFolderOpen}
          onOpenChange={setDeleteFolderOpen}
          organizationId={orgId as string}
          folder={selectedNode}
          onSuccess={() => {
            setDeleteFolderOpen(false);
          }}
        />
      )}

      {/* Initiate Approval Dialog */}
      {selectedNode.type === "document" && hasWorkflowsProduct && (
        <InitiateApprovalDialog
          open={initiateApprovalOpen}
          onOpenChange={setInitiateApprovalOpen}
          organizationId={orgId as string}
          documentId={selectedNode.id}
          documentName={selectedNode.name}
        />
      )}

      {/* Create Signature Request Dialog */}
      {selectedNode.type === "document" && hasSignatureProduct && (
        <CreateSignatureRequestDialog
          open={createSignatureRequestOpen}
          onOpenChange={setCreateSignatureRequestOpen}
          organizationId={orgId as string}
          documentId={selectedNode.id}
          versions={versionsData?.versions || []}
        />
      )}

      {/* Comments Sidebar */}
      {selectedNode.type === "document" && showCommentsSidebar && (
        <div className="fixed right-0 top-0 h-full w-[400px] z-50 shadow-lg">
          <CommentsSidebar
            organizationId={orgId as string}
            documentId={selectedNode.id}
            documentName={selectedNode.name}
            currentUserId={currentUserId}
            currentMemberId={currentMemberId}
            members={
              membersData?.data.map((member) => ({
                id: member.id,
                name: `${member.user.firstName} ${member.user.lastName}`,
                email: member.user.email,
              })) || []
            }
            versions={versionsData?.versions || []}
            onClose={() => setShowCommentsSidebar(false)}
          />
        </div>
      )}
    </div>
  );
}
