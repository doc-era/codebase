"use client";

import { useDroppable } from "@dnd-kit/core";
import { cn } from "@/lib/utils";

interface RootDropZoneProps {
  overId: string | null;
  hasItems: boolean;
}

export function RootDropZone({ overId, hasItems }: RootDropZoneProps) {
  const { setNodeRef } = useDroppable({
    id: "root",
    data: {
      type: "root",
      accepts: ["folder", "document"],
    },
  });

  const isRootOver = overId === "root";

  return (
    <div
      ref={setNodeRef}
      data-droppable-id="root"
      className={cn(
        "mt-4 min-h-[120px] rounded-md border-2 border-dashed transition-colors flex items-center justify-center cursor-pointer relative z-10",
        isRootOver
          ? "bg-primary/20 border-primary border-solid"
          : "border-muted-foreground/30 hover:border-muted-foreground/50"
      )}
    >
      <p
        className={cn(
          "text-sm font-medium pointer-events-none",
          isRootOver ? "text-primary" : "text-muted-foreground"
        )}
      >
        {hasItems
          ? "Solte aqui para mover para a raiz"
          : "Arraste pastas ou documentos para começar"}
      </p>
    </div>
  );
}
