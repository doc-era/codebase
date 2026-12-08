import { Folder } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TreeNode } from "@/types/document";

interface FolderPickerProps {
  nodes: TreeNode[];
  selectedId?: string;
  onSelect: (folderId: string) => void;
  depth?: number;
}

/** Every folder of the organization, indented by depth, to choose a destination. */
export function FolderPicker({ nodes, selectedId, onSelect, depth = 0 }: FolderPickerProps) {
  return (
    <>
      {nodes
        .filter((node) => node.type === "folder")
        .map((folder) => (
          <div key={folder.id}>
            <button
              type="button"
              aria-pressed={selectedId === folder.id}
              onClick={() => onSelect(folder.id)}
              className={cn(
                "flex h-8 w-full items-center gap-2 rounded-de-sm pr-2 text-left text-[13px] hover:bg-de-surface-hover",
                selectedId === folder.id && "bg-de-brand-soft"
              )}
              style={{ paddingLeft: 8 + depth * 14 }}
            >
              <Folder className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="truncate">{folder.name}</span>
            </button>
            <FolderPicker nodes={folder.children ?? []} selectedId={selectedId} onSelect={onSelect} depth={depth + 1} />
          </div>
        ))}
    </>
  );
}
