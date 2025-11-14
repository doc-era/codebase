import { TreeNode } from "@/types/document";

export interface BaseSectionProps {
  selectedNode: TreeNode;
  orgId: string;
}

export interface DocumentSectionProps extends BaseSectionProps {
  selectedNode: TreeNode & { type: "document" };
}

export interface FolderSectionProps extends BaseSectionProps {
  selectedNode: TreeNode & { type: "folder" };
}

export interface PreviewVersion {
  storageFileId: string;
  mimeType: string;
  fileName: string;
  versionId: string;
  versionNumber: number;
}
